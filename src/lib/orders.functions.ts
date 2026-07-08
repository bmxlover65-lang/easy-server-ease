import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { PLANS } from "./plans";

const CreateOrderSchema = z.object({
  planId: z.string().min(1),
  billing: z.object({
    fullName: z.string().min(2).max(120),
    email: z.string().email().max(200),
    phone: z.string().min(6).max(20),
    whatsapp: z.string().min(6).max(20),
    address: z.string().min(3).max(300),
    domain: z.string().min(3).max(200).optional().or(z.literal("")),
  }),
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

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        user_id: userId,
        plan_id: plan.id,
        amount_inr: plan.priceInr,
        billing: data.billing,
        domain: data.billing.domain || null,
        status: "provisioning",
      })
      .select("id")
      .single();
    if (orderErr || !order) throw new Error(orderErr?.message ?? "Failed to create order");

    // Generate mock credentials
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
