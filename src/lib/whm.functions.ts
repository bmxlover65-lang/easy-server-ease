import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  whmCall, readWhmConfig, suggestCpanelUsername, strongPassword,
  normalizeAccount, notifyTelegram,
} from "./whm.server";

/** Admin-only: is WHM wired up, and can we reach it? */
export const whmHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden: admin only");
    const cfg = readWhmConfig();
    if (!cfg) return { configured: false, reachable: false, host: null as string | null, version: null as string | null, error: "WHM_HOST / WHM_USER / WHM_API_TOKEN not set" };
    try {
      const res = await whmCall<any>("version", {}, cfg);
      return { configured: true, reachable: true, host: cfg.host, version: res?.data?.version ?? res?.version ?? "unknown", error: null as string | null };
    } catch (err) {
      return { configured: true, reachable: false, host: cfg.host, version: null, error: (err as Error).message };
    }
  });

/** Admin-only: hosting packages available on the WHM server. */
export const whmPackages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden: admin only");
    const res = await whmCall<any>("listpkgs");
    const pkgs = (res?.data?.pkg ?? []).map((p: any) => ({
      name: p.name, quota: p.QUOTA, bandwidth: p.BWLIMIT, maxAddons: p.MAXADDON, maxSub: p.MAXSUB, maxSql: p.MAXSQL, maxPop: p.MAXPOP,
    }));
    return { packages: pkgs };
  });

/** Admin-only: one-click cPanel account creation on WHM, then activate the order. */
export const whmProvisionOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      orderId: z.string().uuid(),
      username: z.string().min(1).max(16).regex(/^[a-z][a-z0-9]*$/, "lowercase letters/digits, must start with a letter").optional(),
      password: z.string().min(8).max(120).optional(),
      pkg: z.string().max(80).optional().or(z.literal("")),
      domainOverride: z.string().max(200).optional().or(z.literal("")),
      nameservers: z.array(z.string().min(3).max(120)).max(6).optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden: admin only");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("orders").select("id, user_id, plan_id, status, billing, domain").eq("id", data.orderId).maybeSingle();
    if (!order) throw new Error("Order not found");

    const billing = (order.billing ?? {}) as Record<string, any>;
    const domain = (data.domainOverride || order.domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
    if (!domain) throw new Error("This order has no domain — set one before auto-provisioning.");

    const username = data.username ?? suggestCpanelUsername(domain);
    const password = data.password ?? strongPassword(16);

    const created = await whmCall<any>("createacct", {
      username,
      domain,
      password,
      contactemail: billing.email ?? "",
      plan: data.pkg || undefined,
      useregns: 1,
      reseller: 0,
    });

    const info = created?.data ?? {};
    const ip: string = info?.ip ?? readWhmConfig()?.host ?? "";
    const nameservers = data.nameservers?.length
      ? data.nameservers
      : (Array.isArray(info?.nameserver) ? info.nameserver : [info?.nameserver, info?.nameserver2, info?.nameserver3, info?.nameserver4].filter(Boolean)) as string[];

    const loginUrl = `https://${readWhmConfig()?.host}:2083`;

    await supabaseAdmin.from("credentials").delete().eq("order_id", order.id);
    const { error: credErr } = await supabaseAdmin.from("credentials").insert({
      order_id: order.id,
      user_id: order.user_id,
      login_url: loginUrl,
      username,
      password,
      server_ip: ip,
      nameservers: nameservers.length ? nameservers : ["ns1.hyperhost.tech", "ns2.hyperhost.tech"],
      control_panel: "cPanel",
      notes: "Account created automatically on our WHM cluster. Point your domain to the nameservers to go live.",
    });
    if (credErr) throw new Error(credErr.message);

    const payment = (billing.payment ?? {}) as Record<string, unknown>;
    await supabaseAdmin.from("orders").update({
      status: "active",
      activated_at: new Date().toISOString(),
      billing: {
        ...billing,
        whm: { username, package: data.pkg || null, provisionedAt: new Date().toISOString(), host: readWhmConfig()?.host ?? null },
        payment: { ...payment, status: "verified", verifiedAt: new Date().toISOString(), verifiedBy: context.userId },
      },
    }).eq("id", order.id);

    await supabaseAdmin.from("audit_log").insert({
      order_id: order.id, actor_id: context.userId, actor_email: (context as any).claims?.email ?? null,
      action: "whm_account_created", category: "credentials",
      details: { username, domain, ip, package: data.pkg || null, message: "cPanel account auto-created via WHM API" },
    });

    await notifyTelegram(
      `⚡ <b>cPanel AUTO-PROVISIONED</b>\n` +
      `🧾 Order <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
      `🌍 ${domain}\n👤 <code>${username}</code>\n🔑 <code>${password}</code>\n🌐 <code>${ip}</code>\n✅ Status: ACTIVE`,
    );

    return { ok: true, username, password, ip, nameservers, loginUrl };
  });

/** Customer or admin: full cPanel account detail for one order. */
export const whmOrderAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    // RLS: the customer only sees their own credentials row; admins are allowed all.
    const { data: cred } = await context.supabase
      .from("credentials").select("username, control_panel, server_ip, login_url").eq("order_id", data.orderId).maybeSingle();
    if (!cred) return { available: false as const, reason: "no_credentials", account: null };
    if (!readWhmConfig()) return { available: false as const, reason: "not_configured", account: null };
    if (!/cpanel/i.test(cred.control_panel ?? "")) return { available: false as const, reason: "not_cpanel", account: null };

    try {
      const res = await whmCall<any>("accountsummary", { user: cred.username });
      const acct = res?.data?.acct?.[0];
      if (!acct) return { available: false as const, reason: "not_found", account: null };
      return { available: true as const, reason: null, account: normalizeAccount(acct) };
    } catch (err) {
      return { available: false as const, reason: (err as Error).message, account: null };
    }
  });

/** Customer or admin: one-click cPanel login (no password typing). */
export const whmLoginSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ orderId: z.string().uuid(), gotoUri: z.string().max(200).optional().or(z.literal("")) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: cred } = await context.supabase
      .from("credentials").select("username, control_panel").eq("order_id", data.orderId).maybeSingle();
    if (!cred) throw new Error("No credentials on this order yet.");
    if (!/cpanel/i.test(cred.control_panel ?? "")) throw new Error("One-click login is only available for cPanel services.");

    const res = await whmCall<any>("create_user_session", {
      "api.version": 1,
      user: cred.username,
      service: "cpaneld",
      locale: "en",
    });
    const url: string | undefined = res?.data?.url;
    if (!url) throw new Error("WHM did not return a login session URL.");
    const target = data.gotoUri ? `${url}${url.includes("?") ? "&" : "?"}goto_uri=${encodeURIComponent(data.gotoUri)}` : url;
    return { url: target, expires: res?.data?.expires ?? null };
  });

/** Admin-only: rotate the real cPanel password on the server and in our records. */
export const whmChangePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ orderId: z.string().uuid(), password: z.string().min(8).max(120).optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden: admin only");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: cred } = await supabaseAdmin.from("credentials").select("username").eq("order_id", data.orderId).maybeSingle();
    if (!cred) throw new Error("No credentials on this order.");

    const password = data.password ?? strongPassword(16);
    await whmCall("passwd", { user: cred.username, password, db_pass_update: 1 });
    await supabaseAdmin.from("credentials").update({ password }).eq("order_id", data.orderId);
    await supabaseAdmin.from("audit_log").insert({
      order_id: data.orderId, actor_id: context.userId, actor_email: (context as any).claims?.email ?? null,
      action: "cpanel_password_rotated", category: "credentials",
      details: { username: cred.username, message: "cPanel password changed on the server via WHM API" },
    });
    return { ok: true, password };
  });

/** Admin-only: suspend / unsuspend / terminate a cPanel account. */
export const whmAccountAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      orderId: z.string().uuid(),
      action: z.enum(["suspend", "unsuspend", "terminate"]),
      reason: z.string().max(300).optional().or(z.literal("")),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden: admin only");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: cred } = await supabaseAdmin.from("credentials").select("username").eq("order_id", data.orderId).maybeSingle();
    if (!cred) throw new Error("No credentials on this order.");

    if (data.action === "suspend") await whmCall("suspendacct", { user: cred.username, reason: data.reason || "Billing" });
    if (data.action === "unsuspend") await whmCall("unsuspendacct", { user: cred.username });
    if (data.action === "terminate") await whmCall("removeacct", { user: cred.username, keepdns: 0 });

    if (data.action === "terminate") {
      await supabaseAdmin.from("credentials").delete().eq("order_id", data.orderId);
      await supabaseAdmin.from("orders").update({ status: "cancelled" }).eq("id", data.orderId);
    }

    await supabaseAdmin.from("audit_log").insert({
      order_id: data.orderId, actor_id: context.userId, actor_email: (context as any).claims?.email ?? null,
      action: `cpanel_${data.action}`, category: "admin",
      details: { username: cred.username, reason: data.reason || null, message: `cPanel account ${data.action}ed via WHM API` },
    });
    return { ok: true };
  });
