import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { PLANS } from "./plans";

export type BillingCycle = "monthly" | "quarterly" | "semiannually" | "annually";

export const CYCLE_META: Record<BillingCycle, { label: string; months: number; discount: number }> = {
  monthly:      { label: "Monthly",       months: 1,  discount: 0    },
  quarterly:    { label: "Quarterly",     months: 3,  discount: 0.11 },
  semiannually: { label: "Semi-Annually", months: 6,  discount: 0.16 },
  annually:     { label: "Annually",      months: 12, discount: 0.22 },
};

export function cycleTotal(monthly: number, cycle: BillingCycle) {
  const m = CYCLE_META[cycle];
  return Math.round(monthly * m.months * (1 - m.discount));
}
export function cycleOriginal(monthly: number, cycle: BillingCycle) {
  return monthly * CYCLE_META[cycle].months;
}

const CreateOrderSchema = z.object({
  planId: z.string().min(1),
  cycle: z.enum(["monthly", "quarterly", "semiannually", "annually"]),
  domainChoice: z.enum(["register", "transfer", "existing"]),
  domain: z.string().min(3).max(200),
  promoCode: z.string().max(60).optional().or(z.literal("")),
  notes: z.string().max(1000).optional().or(z.literal("")),
  billing: z.object({
    firstName: z.string().min(1).max(80),
    lastName: z.string().min(1).max(80),
    email: z.string().email().max(200),
    phone: z.string().min(6).max(30),
    whatsapp: z.string().min(6).max(30),
    company: z.string().max(120).optional().or(z.literal("")),
    address1: z.string().min(2).max(200),
    address2: z.string().max(200).optional().or(z.literal("")),
    city: z.string().min(1).max(100),
    state: z.string().min(1).max(100),
    postcode: z.string().min(3).max(20),
    country: z.string().min(2).max(80),
  }),
  paymentMethod: z.string().min(1).max(60),
});

function randStr(len: number, alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") {
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
function randIp() {
  return `103.${Math.floor(Math.random() * 240 + 10)}.${Math.floor(Math.random() * 240 + 10)}.${Math.floor(Math.random() * 240 + 10)}`;
}

export const createOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateOrderSchema.parse(input))
  .handler(async ({ data, context }) => {
    const plan = PLANS.find((p) => p.id === data.planId);
    if (!plan) throw new Error("Plan not found");

    const { supabase, userId } = context;

    const totalInr = cycleTotal(plan.priceInr, data.cycle);
    const fullName = `${data.billing.firstName} ${data.billing.lastName}`.trim();

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        user_id: userId,
        plan_id: plan.id,
        amount_inr: totalInr,
        billing: {
          ...data.billing,
          fullName,
          cycle: data.cycle,
          domainChoice: data.domainChoice,
          promoCode: data.promoCode || null,
          notes: data.notes || null,
          paymentMethod: data.paymentMethod,
        },
        domain: data.domain,
        status: "provisioning",
      })
      .select("id")
      .single();
    if (orderErr || !order) throw new Error(orderErr?.message ?? "Failed to create order");

    const isVps = plan.category === "vps";
    const username = isVps ? "root" : `velo_${randStr(4).toLowerCase()}`;
    const password = `${randStr(4)}-${randStr(4)}-${randStr(4)}`;
    const ip = randIp();
    const nameservers = ["ns1.velohost.tech", "ns2.velohost.tech"];
    const loginUrl = isVps ? `https://${ip}:22` : `https://panel.velohost.tech:2083`;

    const { error: credErr } = await supabase.from("credentials").insert({
      order_id: order.id,
      user_id: userId,
      login_url: loginUrl,
      username,
      password,
      server_ip: ip,
      nameservers,
      control_panel: isVps ? "SSH / Virtualizor" : "cPanel",
      notes: isVps
        ? "Root SSH access. Use `ssh root@IP` and the password below. Change immediately after first login."
        : "Log in to cPanel with the credentials below. Point your domain to the nameservers to go live.",
    });
    if (credErr) throw new Error(credErr.message);

    await supabase.from("orders").update({ status: "active", activated_at: new Date().toISOString() }).eq("id", order.id);

    return { orderId: order.id as string };
  });
