// Server-only: daily renewal reminder sweep (7 / 3 / 1 days before expiry).
import { servicePeriod } from "@/lib/expiry";
import { PLANS } from "@/lib/plans";

export const MILESTONES = [7, 3, 1] as const;

export async function runRenewalReminders(): Promise<{ sent: number; skipped: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");

  const { data: orders, error } = await supabaseAdmin
    .from("orders")
    .select("id, user_id, plan_id, status, billing, domain, amount_inr, created_at, activated_at")
    .eq("status", "active");
  if (error) throw new Error(error.message);

  const { data: creds } = await supabaseAdmin.from("credentials").select("order_id, server_ip");
  const ipByOrder = new Map((creds ?? []).map((c: any) => [c.order_id, c.server_ip as string]));

  const sent: string[] = [];
  const skipped: string[] = [];

  for (const o of orders ?? []) {
    const period = servicePeriod(o as any);
    if (period.isExpired) continue;

    const milestone = MILESTONES.find((m) => period.daysLeft === m);
    if (milestone === undefined) { skipped.push(o.id); continue; }

    const action = `renewal_reminder_${milestone}d`;
    const { data: already } = await supabaseAdmin
      .from("audit_log")
      .select("id")
      .eq("order_id", o.id)
      .eq("action", action)
      .limit(1);
    if (already && already.length > 0) { skipped.push(o.id); continue; }

    const billing = (o.billing ?? {}) as any;
    const email: string | undefined = billing.email;
    if (!email) { skipped.push(o.id); continue; }

    const plan = PLANS.find((p) => p.id === o.plan_id);
    try {
      await sendTemplateEmail("renewal-reminder", email, {
        idempotencyKey: `renewal-${o.id}-${milestone}d-${period.end.toISOString().slice(0, 10)}`,
        templateData: {
          customerName: billing.fullName ?? undefined,
          planName: plan?.name ?? "Your service",
          orderId: o.id.slice(0, 8).toUpperCase(),
          hostname: billing.shulker?.hostname ?? o.domain ?? undefined,
          serverIp: ipByOrder.get(o.id) ?? undefined,
          daysLeft: milestone,
          renewalDate: period.end.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
          amountInr: o.amount_inr ?? undefined,
          renewUrl: `https://www.hyperhostbe.com/services/${o.id}`,
        },
      });
      await supabaseAdmin.from("audit_log").insert({
        order_id: o.id, actor_id: null, actor_email: "system@renewals",
        action, category: "system",
        details: { daysLeft: milestone, renewalDate: period.end.toISOString(), email },
      });
      sent.push(o.id);
    } catch (e) {
      console.error("renewal reminder failed", o.id, e);
      skipped.push(o.id);
    }
  }

  return { sent: sent.length, skipped: skipped.length };
}
