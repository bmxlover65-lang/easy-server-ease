import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { PLANS, getAvailablePlan, isWindowsVps, validateWindowsVpsOs, hasWindowsVpsCredentials } from "./plans";
import { vpsAddonsMonthly, vpsAddonLines, DEFAULT_VPS_CONFIG, type VpsConfig } from "./vps-config";

import { rdpPrice, RDP_LOCATIONS, RDP_OS_OPTIONS } from "./rdp-pricing";

import { assertCapability } from "@/lib/admin-roles";


export type BillingCycle = "monthly" | "quarterly" | "semiannually" | "annually" | "biennially" | "triennially";

// No term discounts — every cycle is billed at the flat monthly rate.
export const CYCLE_META: Record<BillingCycle, { label: string; months: number; discount: number }> = {
  monthly:      { label: "Monthly",       months: 1,  discount: 0 },
  quarterly:    { label: "Quarterly",     months: 3,  discount: 0 },
  semiannually: { label: "Semi-Annually", months: 6,  discount: 0 },
  annually:     { label: "Annually",      months: 12, discount: 0 },
  biennially:   { label: "24 Months", months: 24, discount: 0 },
  triennially:  { label: "36 Months", months: 36, discount: 0 },
};

/** Flat statutory + processing charges applied once per order. */
export const GST_INR = 15;
export const GATEWAY_FEE_INR = 10;
export const ORDER_FEES_INR = GST_INR + GATEWAY_FEE_INR;

export function cycleTotal(monthly: number, cycle: BillingCycle) {
  return Math.round(monthly * CYCLE_META[cycle].months);
}
export function cycleOriginal(monthly: number, cycle: BillingCycle) {
  return monthly * CYCLE_META[cycle].months;
}
/** Final payable amount: plan total − promo + GST + gateway charge. */
export function orderTotal(subtotalInr: number, discountInr = 0) {
  return Math.max(0, subtotalInr - discountInr) + ORDER_FEES_INR;
}

const CreateOrderSchema = z.object({
  planId: z.string().min(1),
  cycle: z.enum(["monthly", "quarterly", "semiannually", "annually", "biennially", "triennially"]),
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
  vpsConfig: z.object({
    hostname: z.string().min(3).max(200),
    rootPassword: z.string().min(8).max(128),
    location: z.string().min(2).max(80),
    os: z.string().min(2).max(60),
    extraIps: z.number().int().min(0).max(200),
    extraSpaceGb: z.number().int().min(0).max(1000),
    license: z.enum(["none", "cpanel", "cpanel_all", "da", "da_all"]),
    backup: z.boolean(),
  }).optional(),
});

async function sendTelegram(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID ?? "1896145195";
  if (!token) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
  } catch (err) {
    console.error("telegram notify failed", err);
  }
}

function randStr(len: number, alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") {
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
function randIp() {
  return `103.${Math.floor(Math.random() * 240 + 10)}.${Math.floor(Math.random() * 240 + 10)}.${Math.floor(Math.random() * 240 + 10)}`;
}

// Creates a PENDING order. No credentials until admin verifies payment.
export const createOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateOrderSchema.parse(input))
  .handler(async ({ data, context }) => {
    const plan = getAvailablePlan(data.planId);
    if (!plan) throw new Error("Plan not found");

    const { supabase, userId } = context;
    const vpsConfig: VpsConfig | null =
      plan.category === "vps" ? { ...DEFAULT_VPS_CONFIG, ...(data.vpsConfig ?? {}) } : null;
    if (!validateWindowsVpsOs(plan, vpsConfig?.os)) throw new Error("Choose a Windows operating system for this RDP plan.");
    // Add-ons are priced server-side; the client total is never trusted.
    const addonsMonthly = vpsConfig ? vpsAddonsMonthly(vpsConfig) : 0;
    const windows = isWindowsVps(plan);
    if (!windows && (data.cycle === "biennially" || data.cycle === "triennially")) throw new Error("This billing cycle is only available for Windows RDP.");
    if (windows && (!vpsConfig || !RDP_LOCATIONS.some(l => l === vpsConfig.location) || !RDP_OS_OPTIONS.some(o => o === vpsConfig.os))) {
      throw new Error("Choose an available RDP location and Windows version.");
    }
    const rdpPricing = windows && vpsConfig ? rdpPrice(plan.priceInr, addonsMonthly, vpsConfig.location, data.cycle) : null;
    const subtotalInr = rdpPricing?.subtotal ?? cycleTotal(plan.priceInr + addonsMonthly, data.cycle);

    // Promo codes are re-validated server-side — the client price is never trusted.
    let discountInr = 0;
    let promoCode: string | null = null;
    if (data.promoCode && data.promoCode.trim()) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { promoDiscount, promoRejection } = await import("./promo");
      const { data: row } = await supabaseAdmin
        .from("promo_codes")
        .select("*")
        .ilike("code", data.promoCode.trim())
        .maybeSingle();
      if (row) {
        const promo = row as unknown as import("./promo").PromoCode;
        if (!promoRejection(promo, { amountInr: subtotalInr, category: plan.category })) {
          discountInr = Math.min(promoDiscount(promo, subtotalInr), rdpPricing ? rdpPricing.setupFee : subtotalInr);
          promoCode = promo.code;
          await supabaseAdmin
            .from("promo_codes")
            .update({ used_count: promo.used_count + 1 } as never)
            .eq("code", promo.code);
        }
      }
    }

    const totalInr = orderTotal(subtotalInr, discountInr);
    const fullName = `${data.billing.firstName} ${data.billing.lastName}`.trim();

    // Catalog self-heal: make sure the plan row exists so the FK on orders.plan_id holds
    // for plans that only live in the static catalog yet.
    {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("plans").upsert(
        {
          id: plan.id,
          category: plan.category,
          name: plan.name,
          tagline: plan.tagline,
          price_inr: plan.priceInr,
          specs: plan.specs as never,
          features: plan.features,
          popular: plan.popular ?? false,
        } as never,
        { onConflict: "id" },
      );
    }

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
          promoCode,
          subtotalInr,
          discountInr,
          addonsMonthlyInr: addonsMonthly,
          ...(rdpPricing ? { rdpPricing } : {}),
          vpsConfig,
          vpsAddonLines: vpsConfig ? vpsAddonLines(vpsConfig) : null,
          gstInr: GST_INR,
          gatewayFeeInr: GATEWAY_FEE_INR,
          notes: data.notes || null,
          paymentMethod: data.paymentMethod,
        },
        domain: data.domain,
        status: "pending_payment",
      })
      .select("id")
      .single();
    if (orderErr || !order) throw new Error(orderErr?.message ?? "Failed to create order");

    const kind = plan.category === "vps" ? "🖥 VPS" : "🌐 Hosting";
    await sendTelegram(
      `🆕 <b>NEW ORDER — awaiting payment</b>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🧾 <b>Order:</b> <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
      `📦 <b>Plan:</b> ${plan.name}  <i>(${kind})</i>\n` +
      `🌍 <b>${vpsConfig ? "Hostname" : "Domain"}:</b> ${data.domain}\n` +
      (vpsConfig
        ? `🗺 <b>Location:</b> ${vpsConfig.location}\n💿 <b>OS:</b> ${vpsConfig.os}\n` +
          `➕ <b>Add-ons:</b> ${vpsConfig.extraIps} IP · ${vpsConfig.extraSpaceGb} GB · ${vpsConfig.license} · backup ${vpsConfig.backup ? "yes" : "no"}\n`
        : "") +
      `💳 <b>Amount:</b> ₹${totalInr}  <i>(${CYCLE_META[data.cycle].label})</i>\n` +
      (discountInr ? `🎟 <b>Promo:</b> ${promoCode} — ₹${discountInr} off\n` : "") +
      `━━━━━━━━━━━━━━━━━━\n` +
      `👤 <b>Customer:</b> ${fullName}\n` +
      `✉️ ${data.billing.email}\n` +
      `📱 WhatsApp: <code>${data.billing.whatsapp}</code>\n` +
      `🏙 ${data.billing.city}, ${data.billing.state}, ${data.billing.country}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `⏳ <b>Status:</b> PENDING_PAYMENT`
    );

    return { orderId: order.id as string };
  });

const SubmitPaymentSchema = z.object({
  orderId: z.string().uuid(),
  txnRef: z.string().min(6).max(64),
  method: z.string().min(1).max(60),
});

// Customer submits UPI/UTR reference. Moves order to admin review — NO credentials yet.
export const submitPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SubmitPaymentSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: order, error: oErr } = await supabase
      .from("orders")
      .select("id, user_id, plan_id, status, billing, domain, amount_inr")
      .eq("id", data.orderId)
      .maybeSingle();
    if (oErr || !order) throw new Error("Order not found");
    if (order.user_id !== userId) throw new Error("Forbidden");
    if (order.status === "active") return { orderId: order.id, status: "active" as const };

    const billing = (order.billing ?? {}) as Record<string, unknown>;

    // Use service role to update status (customer's RLS blocks UPDATE on orders).
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: updErr } = await supabaseAdmin
      .from("orders")
      .update({
        status: "payment_review",
        billing: {
          ...billing,
          payment: {
            method: data.method,
            txnRef: data.txnRef,
            submittedAt: new Date().toISOString(),
            status: "awaiting_verification",
          },
        },
      })
      .eq("id", order.id);
    if (updErr) throw new Error(updErr.message);

    const planInfo = PLANS.find((p) => p.id === order.plan_id);
    const kind = planInfo?.category === "vps" ? "🖥 VPS" : "🌐 Hosting";
    const bill = billing as any;
    await sendTelegram(
      `💰 <b>PAYMENT SUBMITTED — verify now</b>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🧾 <b>Order:</b> <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
      `📦 <b>Plan:</b> ${planInfo?.name ?? order.plan_id}  <i>(${kind})</i>\n` +
      `🌍 <b>Domain:</b> ${order.domain}\n` +
      `💳 <b>Amount:</b> ₹${order.amount_inr}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `👤 <b>From:</b> ${bill.fullName ?? "—"} (${bill.email ?? "—"})\n` +
      `📱 WA: <code>${bill.whatsapp ?? "—"}</code>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🏦 <b>Method:</b> ${data.method.toUpperCase()}\n` +
      `🔖 <b>UTR/Ref:</b> <code>${data.txnRef}</code>\n` +
      `⏳ <b>Status:</b> PAYMENT_REVIEW\n\n` +
      `👉 Open admin panel to approve.`
    );

    return { orderId: order.id, status: "payment_review" as const };
  });

const ApproveSchema = z.object({
  orderId: z.string().uuid(),
  credentials: z.object({
    loginUrl: z.string().min(3).max(300),
    username: z.string().min(1).max(120),
    password: z.string().min(4).max(120),
    serverIp: z.string().min(3).max(60),
    nameservers: z.array(z.string().min(3).max(120)).min(1).max(6),
    controlPanel: z.string().min(1).max(80),
    notes: z.string().max(1000).optional().or(z.literal("")),
  }).optional(),
});

// Admin approves: provisions credentials (manual or auto) & activates the service.
export const adminApproveOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ApproveSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCapability(supabase, userId, "operations");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select("id, user_id, plan_id, status, billing, domain")
      .eq("id", data.orderId)
      .maybeSingle();
    if (error || !order) throw new Error("Order not found");
    if (order.status === "active") return { orderId: order.id, status: "active" as const };

    const plan = PLANS.find((p) => p.id === order.plan_id);
    if (!plan) throw new Error("Plan unavailable");

    const isVps = plan.category === "vps";

    // VPS orders: build the real server on the reseller API the moment we approve.
    // Only falls back to manual credentials if automation is off or the API fails.
    if (!hasWindowsVpsCredentials(plan, data.credentials)) {
      throw new Error("Set up this Windows VPS with your Windows server provider, then enter its real IP, Administrator username, password, RDP control panel and connection address before activation.");
    }
    if (isVps && !isWindowsVps(plan) && !data.credentials) {
      const { getResellerPricing, provisionOrderOnShulker } = await import("@/lib/shulker-provision.server");
      const pricing = await getResellerPricing();
      const { getShulkerConfig } = await import("@/lib/shulker.server");
      if (pricing.autoProvisionOnApprove && (await getShulkerConfig())) {
        const result = await provisionOrderOnShulker({
          orderId: order.id,
          actorId: userId,
          actorEmail: (context as any).claims?.email ?? null,
        });
        if (result.ok) {
          return { orderId: order.id, status: "active" as const, autoProvisioned: true, serviceId: result.serviceId, ip: result.ip };
        }
        throw new Error(`Auto-provisioning failed (${result.failedStep}): ${result.error}`);
      }
    }

    const c = data.credentials;
    const username = c?.username ?? (isVps ? "root" : `hyper_${randStr(4).toLowerCase()}`);
    const password = c?.password ?? `${randStr(4)}-${randStr(4)}-${randStr(4)}`;
    const ip = c?.serverIp ?? randIp();
    const nameservers = c?.nameservers ?? ["ns1.hyperhost.tech", "ns2.hyperhost.tech"];
    const controlPanel = c?.controlPanel ?? (isVps ? "SSH / Virtualizor" : "cPanel");
    const loginUrl = c?.loginUrl ?? (isVps ? `https://${ip}:22` : `https://panel.hyperhost.tech:2083`);
    const notes = c?.notes || (isVps
      ? "Root SSH access. Change the password immediately after first login."
      : "Log in to cPanel with the credentials. Point your domain to the nameservers to go live.");

    const { error: credErr } = await supabaseAdmin.from("credentials").insert({
      order_id: order.id,
      user_id: order.user_id,
      login_url: loginUrl,
      username,
      password,
      server_ip: ip,
      nameservers,
      control_panel: controlPanel,
      notes,
    });
    if (credErr) throw new Error(credErr.message);

    const billing = (order.billing ?? {}) as Record<string, unknown>;
    const payment = (billing.payment ?? {}) as Record<string, unknown>;
    await supabaseAdmin
      .from("orders")
      .update({
        status: "active",
        activated_at: new Date().toISOString(),
        billing: {
          ...billing,
          payment: { ...payment, status: "verified", verifiedAt: new Date().toISOString(), verifiedBy: userId },
        },
      })
      .eq("id", order.id);

    await supabaseAdmin.from("audit_log").insert({
      order_id: order.id, actor_id: userId, actor_email: (context as any).claims?.email ?? null,
      action: "credentials_created", category: "credentials",
      details: { username, serverIp: ip, controlPanel, loginUrl, message: "Order approved & credentials issued" },
    });

    const kind2 = plan.category === "vps" ? "🖥 VPS" : "🌐 Hosting";
    const bill2 = (order.billing ?? {}) as any;
    await sendTelegram(
      `✅ <b>ORDER ACTIVATED</b>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🧾 <b>Order:</b> <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
      `📦 <b>Plan:</b> ${plan.name}  <i>(${kind2})</i>\n` +
      `🌍 <b>Domain:</b> ${order.domain}\n` +
      `👤 <b>Customer:</b> ${bill2.fullName ?? "—"} (${bill2.email ?? "—"})\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🌐 <b>Server IP:</b> <code>${ip}</code>\n` +
      `👤 <b>Login user:</b> <code>${username}</code>\n` +
      `🔑 <b>Password:</b> <code>${password}</code>\n` +
      `🖥 <b>Panel:</b> ${controlPanel}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `✅ <b>Status:</b> ACTIVE  ·  Payment VERIFIED`
    );

    // Auto-email the customer their server access details (VPS: IP, port, SSH, root password).
    const bill3 = (order.billing ?? {}) as any;
    const customerEmail: string | undefined = bill3.email;
    const vpsCfg = (bill3.vpsConfig ?? {}) as any;
    if (isVps && customerEmail) {
      try {
        const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
        const sshPort = String(c?.loginUrl?.match(/:(\d+)$/)?.[1] ?? "22");
        await sendTemplateEmail("vps-credentials", customerEmail, {
          idempotencyKey: `vps-credentials-${order.id}`,
          templateData: {
            customerName: bill3.fullName ?? undefined,
            planName: plan.name,
            orderId: order.id.slice(0, 8).toUpperCase(),
            hostname: vpsCfg.hostname ?? order.domain ?? undefined,
            os: vpsCfg.os ?? undefined,
            location: vpsCfg.location ?? plan.specs.location ?? undefined,
            serverIp: ip,
            sshPort,
            username,
            password,
            panel: controlPanel,
            loginUrl,
            notes,
          },
        });
      } catch (e) {
        console.error("VPS credential email failed", e);
      }
    }

    return { orderId: order.id, status: "active" as const };

  });

// Admin lists every user with profile + order stats.
export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await assertCapability(supabase, userId, "customers");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: authList, error: authErr } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (authErr) throw new Error(authErr.message);

    const { data: orders } = await supabaseAdmin.from("orders").select("id, user_id, status, amount_inr, plan_id, created_at, domain");
    const byUser = new Map<string, { total: number; active: number; pending: number; review: number; revenue: number; last: string | null }>();
    (orders ?? []).forEach((o) => {
      const b = byUser.get(o.user_id) ?? { total: 0, active: 0, pending: 0, review: 0, revenue: 0, last: null };
      b.total += 1;
      if (o.status === "active") { b.active += 1; b.revenue += o.amount_inr ?? 0; }
      if (o.status === "pending_payment") b.pending += 1;
      if (o.status === "payment_review") b.review += 1;
      if (!b.last || (o.created_at && o.created_at > b.last)) b.last = o.created_at;
      byUser.set(o.user_id, b);
    });

    return {
      users: authList.users.map((u) => ({
        id: u.id,
        email: u.email ?? "",
        fullName: (u.user_metadata as Record<string, unknown> | null)?.full_name as string | undefined ?? "",
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        stats: byUser.get(u.id) ?? { total: 0, active: 0, pending: 0, review: 0, revenue: 0, last: null },
      })),
      totalOrders: orders?.length ?? 0,
    };
  });

// Admin edits credentials on an already-active order (password rotation, IP change, etc.)
const UpdateCredsSchema = z.object({
  orderId: z.string().uuid(),
  credentials: z.object({
    loginUrl: z.string().min(3).max(300),
    username: z.string().min(1).max(120),
    password: z.string().min(4).max(120),
    serverIp: z.string().min(3).max(60),
    nameservers: z.array(z.string().min(3).max(120)).min(1).max(6),
    controlPanel: z.string().min(1).max(80),
    notes: z.string().max(1000).optional().or(z.literal("")),
  }),
});

export const adminUpdateCredentials = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UpdateCredsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCapability(supabase, userId, "credentials");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const c = data.credentials;

    const { data: order } = await supabaseAdmin.from("orders").select("user_id").eq("id", data.orderId).maybeSingle();
    if (!order) throw new Error("Order not found");

    await supabaseAdmin.from("credentials").delete().eq("order_id", data.orderId);
    const { error } = await supabaseAdmin.from("credentials").insert({
      order_id: data.orderId,
      user_id: order.user_id,
      login_url: c.loginUrl,
      username: c.username,
      password: c.password,
      server_ip: c.serverIp,
      nameservers: c.nameservers,
      control_panel: c.controlPanel,
      notes: c.notes || "",
    });
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("audit_log").insert({
      order_id: data.orderId, actor_id: userId, actor_email: (context as any).claims?.email ?? null,
      action: "credentials_updated", category: "credentials",
      details: { username: c.username, serverIp: c.serverIp, controlPanel: c.controlPanel, message: "Live credentials rotated by admin" },
    });

    await sendTelegram(
      `🔧 <b>Credentials updated</b>\nOrder <code>#${data.orderId.slice(0, 8).toUpperCase()}</code>\nNew user: <code>${c.username}</code>\nNew IP: <code>${c.serverIp}</code>`
    );
    return { ok: true };
  });



// Admin rejects payment (reverts to pending_payment so customer can retry).
export const adminRejectOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid(), reason: z.string().max(300).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCapability(supabase, userId, "operations");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin.from("orders").select("id, billing").eq("id", data.orderId).maybeSingle();
    if (!order) throw new Error("Order not found");

    const billing = (order.billing ?? {}) as Record<string, unknown>;
    const payment = (billing.payment ?? {}) as Record<string, unknown>;
    await supabaseAdmin
      .from("orders")
      .update({
        status: "pending_payment",
        billing: { ...billing, payment: { ...payment, status: "rejected", rejectedAt: new Date().toISOString(), rejectionReason: data.reason ?? "" } },
      })
      .eq("id", order.id);

    const b = billing as any;
    await sendTelegram(
      `❌ <b>PAYMENT REJECTED</b>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🧾 <b>Order:</b> <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
      `👤 ${b.fullName ?? "—"} (${b.email ?? "—"})\n` +
      (data.reason ? `📝 Reason: ${data.reason}\n` : "") +
      `⏳ <b>Status:</b> PENDING_PAYMENT (customer can retry)`
    );
    return { ok: true };
  });

// Admin verifies the payment only: order moves to "provisioning" (processing),
// credentials/server are issued later with Approve.
export const adminVerifyPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid(), note: z.string().max(300).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCapability(supabase, userId, "operations");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin.from("orders").select("id, status, billing").eq("id", data.orderId).maybeSingle();
    if (!order) throw new Error("Order not found");
    if (order.status === "active") return { ok: true, status: "active" as const };

    const billing = (order.billing ?? {}) as Record<string, unknown>;
    const payment = (billing.payment ?? {}) as Record<string, unknown>;
    const { error } = await supabaseAdmin
      .from("orders")
      .update({
        status: "provisioning",
        billing: {
          ...billing,
          payment: {
            ...payment,
            status: "verified",
            verifiedAt: new Date().toISOString(),
            verifiedBy: userId,
            verifyNote: data.note ?? "",
          },
        },
      })
      .eq("id", order.id);
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("audit_log").insert({
      order_id: order.id, actor_id: userId, actor_email: (context as any).claims?.email ?? null,
      action: "payment_verified", category: "payment",
      details: { previousStatus: order.status, newStatus: "provisioning", note: data.note ?? "" },
    });

    const b = billing as any;
    await sendTelegram(
      `💰 <b>PAYMENT VERIFIED</b>\n` +
      `🧾 <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
      `👤 ${b.fullName ?? "—"} (${b.email ?? "—"})\n` +
      `⚙️ <b>Status:</b> PROCESSING (provisioning)`
    );
    return { ok: true, status: "provisioning" as const };
  });

// Admin cancels/refuses an order outright — it stops showing as a live service.
export const adminCancelOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid(), reason: z.string().max(300).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCapability(supabase, userId, "operations");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin.from("orders").select("id, status, billing").eq("id", data.orderId).maybeSingle();
    if (!order) throw new Error("Order not found");

    const billing = (order.billing ?? {}) as Record<string, unknown>;
    const payment = (billing.payment ?? {}) as Record<string, unknown>;
    const { error } = await supabaseAdmin
      .from("orders")
      .update({
        status: "cancelled",
        billing: {
          ...billing,
          payment: { ...payment, status: "cancelled", cancelledAt: new Date().toISOString(), cancelReason: data.reason ?? "" },
        },
      })
      .eq("id", order.id);
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("audit_log").insert({
      order_id: order.id, actor_id: userId, actor_email: (context as any).claims?.email ?? null,
      action: "order_cancelled", category: "admin",
      details: { previousStatus: order.status, reason: data.reason ?? "" },
    });

    const b = billing as any;
    await sendTelegram(
      `🚫 <b>ORDER CANCELLED</b>\n` +
      `🧾 <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
      `👤 ${b.fullName ?? "—"} (${b.email ?? "—"})\n` +
      (data.reason ? `📝 Reason: ${data.reason}` : "")
    );
    return { ok: true };
  });



// Bootstrap the HyperHost admin account. Idempotent — safe to call repeatedly.
export const bootstrapAdmin = createServerFn({ method: "POST" }).handler(async () => {
  const email = "hyperadmin@gmail.com";
  const password = "hyperji";
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // Find or create the auth user
  const { data: list, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (listErr) throw new Error(listErr.message);
  let user = list.users.find((u) => u.email?.toLowerCase() === email);
  if (!user) {
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "HyperHost Admin" },
    });
    if (createErr) throw new Error(createErr.message);
    user = created.user!;
  }

  // Ensure admin role
  await supabaseAdmin.from("user_roles").upsert(
    { user_id: user.id, role: "admin" as const },
    { onConflict: "user_id,role" }
  );

  return { ok: true, email };
});
