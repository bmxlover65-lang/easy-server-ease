import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  whmCall, cpanelUapi, getWhmConfig, readWhmConfig, suggestCpanelUsername, strongPassword,
  normalizeAccount, notifyTelegram, type WhmConfig,
} from "./whm.server";

async function assertAdmin(context: any) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Forbidden: admin only");
}

// ───────────────────────── Configuration ─────────────────────────

/** Admin-only: read the saved WHM connection (token masked, never returned in full). */
export const whmGetConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const cfg = await getWhmConfig();
    const envCfg = readWhmConfig();
    return {
      host: cfg?.host ?? "",
      port: cfg?.port ?? "2087",
      user: cfg?.user ?? "root",
      tokenMask: cfg?.token ? `${cfg.token.slice(0, 4)}••••••••${cfg.token.slice(-4)}` : "",
      hasToken: Boolean(cfg?.token),
      source: cfg?.source ?? null,
      secretsFallback: Boolean(envCfg),
    };
  });

/** Admin-only: save hostname / port / WHM user / API token. Leave token blank to keep the current one. */
export const whmSaveConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      host: z.string().min(3).max(200),
      port: z.string().regex(/^\d{2,5}$/, "Port must be numeric").default("2087"),
      user: z.string().min(1).max(60).default("root"),
      token: z.string().max(200).optional().or(z.literal("")),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const current = await getWhmConfig();
    const token = data.token?.trim() ? data.token.trim() : current?.token;
    if (!token) throw new Error("An API token is required the first time you save.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("integration_settings").upsert({
      key: "whm",
      value: { host: data.host.trim(), port: data.port, user: data.user.trim(), token },
      updated_at: new Date().toISOString(),
      updated_by: context.userId,
    });
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("audit_log").insert({
      order_id: null, actor_id: context.userId, actor_email: (context as any).claims?.email ?? null,
      action: "whm_config_saved", category: "admin",
      details: { host: data.host, port: data.port, user: data.user, tokenChanged: Boolean(data.token?.trim()) },
    });
    return { ok: true };
  });

/** Admin-only: live connection test — optionally against values that are not saved yet. */
export const whmTestConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      host: z.string().max(200).optional().or(z.literal("")),
      port: z.string().max(6).optional().or(z.literal("")),
      user: z.string().max(60).optional().or(z.literal("")),
      token: z.string().max(200).optional().or(z.literal("")),
    }).optional().default({}).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const saved = await getWhmConfig();
    const cfg: WhmConfig | null =
      data.host && data.user && (data.token || saved?.token)
        ? {
            host: data.host.replace(/^https?:\/\//, "").replace(/\/+$/, ""),
            port: data.port || "2087",
            user: data.user,
            token: (data.token || saved?.token) as string,
            source: "database",
          }
        : saved;

    if (!cfg) return { ok: false, host: null as string | null, version: null as string | null, hostname: null as string | null, accounts: null as number | null, error: "WHM is not configured yet." };

    const started = Date.now();
    try {
      const ver = await whmCall<any>("version", {}, cfg);
      let hostname: string | null = null;
      let accounts: number | null = null;
      try {
        const hn = await whmCall<any>("gethostname", {}, cfg);
        hostname = hn?.data?.hostname ?? null;
      } catch { /* optional */ }
      try {
        const list = await whmCall<any>("listaccts", {}, cfg);
        accounts = Array.isArray(list?.data?.acct) ? list.data.acct.length : null;
      } catch { /* optional */ }
      return {
        ok: true, host: cfg.host, hostname, accounts,
        version: ver?.data?.version ?? ver?.version ?? "unknown",
        latencyMs: Date.now() - started, error: null as string | null,
      };
    } catch (err) {
      return { ok: false, host: cfg.host, hostname: null, accounts: null, version: null, latencyMs: Date.now() - started, error: (err as Error).message };
    }
  });

/** Admin-only: is WHM wired up, and can we reach it? */
export const whmHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const cfg = await getWhmConfig();
    if (!cfg) return { configured: false, reachable: false, host: null as string | null, version: null as string | null, error: "WHM hostname / user / API token not set" };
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
    await assertAdmin(context);
    const res = await whmCall<any>("listpkgs");
    const pkgs = (res?.data?.pkg ?? []).map((p: any) => ({
      name: p.name, quota: p.QUOTA, bandwidth: p.BWLIMIT, maxAddons: p.MAXADDON, maxSub: p.MAXSUB, maxSql: p.MAXSQL, maxPop: p.MAXPOP,
    }));
    return { packages: pkgs };
  });

// ───────────────────────── Provisioning (step timeline) ─────────────────────────

export type ProvisionStep = {
  key: string;
  label: string;
  status: "ok" | "failed" | "skipped" | "pending";
  detail?: string | null;
  ms?: number;
};

/**
 * Admin-only: one-click cPanel account creation on WHM, then activate the order.
 * Never throws for operational failures — returns a step timeline so the UI can show
 * exactly where it stopped, why, and offer a retry.
 */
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
      /** Reuse an account that already exists on the server instead of failing. */
      adoptExisting: z.boolean().default(false),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);

    const steps: ProvisionStep[] = [];
    const track = async <T,>(key: string, label: string, fn: () => Promise<T>): Promise<T> => {
      const t0 = Date.now();
      try {
        const out = await fn();
        steps.push({ key, label, status: "ok", ms: Date.now() - t0 });
        return out;
      } catch (err) {
        steps.push({ key, label, status: "failed", detail: (err as Error).message, ms: Date.now() - t0 });
        throw err;
      }
    };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let username = "";
    let password = "";

    try {
      const cfg = await track("config", "Reading WHM connection", async () => {
        const c = await getWhmConfig();
        if (!c) throw new Error("WHM is not configured. Open Admin → WHM server and save the hostname, user and API token.");
        return c;
      });

      await track("reach", `Contacting ${cfg.host}`, async () => {
        await whmCall("version", {}, cfg);
      });

      const order = await track("order", "Loading order & billing details", async () => {
        const { data: o } = await supabaseAdmin
          .from("orders").select("id, user_id, plan_id, status, billing, domain").eq("id", data.orderId).maybeSingle();
        if (!o) throw new Error("Order not found");
        return o;
      });

      const billing = (order.billing ?? {}) as Record<string, any>;
      const domain = (data.domainOverride || order.domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");

      await track("domain", "Validating domain", async () => {
        if (!domain) throw new Error("This order has no domain — set one before auto-provisioning.");
        if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) throw new Error(`"${domain}" is not a valid domain name.`);
      });

      username = data.username ?? suggestCpanelUsername(domain);
      password = data.password ?? strongPassword(16);

      let info: any = {};
      let adopted = false;

      await track("createacct", `Creating cPanel account ${username}`, async () => {
        try {
          const created = await whmCall<any>("createacct", {
            username, domain, password,
            contactemail: billing["email"] ?? "",
            plan: data.pkg || undefined,
            useregns: 1,
            reseller: 0,
          }, cfg);
          info = created?.data ?? {};
        } catch (err) {
          const msg = (err as Error).message;
          const exists = /already exists|taken|in use/i.test(msg);
          if (exists && data.adoptExisting) {
            adopted = true;
            const sum = await whmCall<any>("accountsummary", { user: username }, cfg);
            info = sum?.data?.acct?.[0] ?? {};
            await whmCall("passwd", { user: username, password, db_pass_update: 1 }, cfg);
            return;
          }
          if (exists) {
            throw new Error(`${msg} — retry with "Adopt existing account" to reuse it and reset its password.`);
          }
          throw err;
        }
      });

      if (adopted) {
        steps[steps.length - 1]!.detail = "Existing account adopted and password reset";
      }

      const ip: string = info?.ip ?? cfg.host;
      const nameservers = data.nameservers?.length
        ? data.nameservers
        : ((Array.isArray(info?.nameserver) ? info.nameserver : [info?.nameserver, info?.nameserver2, info?.nameserver3, info?.nameserver4].filter(Boolean)) as string[]);
      const loginUrl = `https://${cfg.host}:2083`;

      await track("credentials", "Saving customer credentials", async () => {
        await supabaseAdmin.from("credentials").delete().eq("order_id", order.id);
        const { error } = await supabaseAdmin.from("credentials").insert({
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
        if (error) throw new Error(error.message);
      });

      await track("activate", "Activating the order", async () => {
        const payment = (billing["payment"] ?? {}) as Record<string, unknown>;
        const { error } = await supabaseAdmin.from("orders").update({
          status: "active",
          activated_at: new Date().toISOString(),
          billing: {
            ...billing,
            whm: { username, package: data.pkg || null, provisionedAt: new Date().toISOString(), host: cfg.host, adopted },
            payment: { ...payment, status: "verified", verifiedAt: new Date().toISOString(), verifiedBy: context.userId },
          },
        }).eq("id", order.id);
        if (error) throw new Error(error.message);
      });

      await track("notify", "Logging & notifying", async () => {
        await supabaseAdmin.from("audit_log").insert({
          order_id: order.id, actor_id: context.userId, actor_email: (context as any).claims?.email ?? null,
          action: "whm_account_created", category: "credentials",
          details: { username, domain, ip, package: data.pkg || null, adopted, message: "cPanel account auto-created via WHM API" },
        });
        await notifyTelegram(
          `⚡ <b>cPanel AUTO-PROVISIONED</b>\n` +
          `🧾 Order <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
          `🌍 ${domain}\n👤 <code>${username}</code>\n🔑 <code>${password}</code>\n🌐 <code>${ip}</code>\n✅ Status: ACTIVE`,
        );
      });

      return { ok: true as const, steps, username, password, ip, nameservers, loginUrl, failedStep: null as string | null, error: null as string | null };
    } catch (err) {
      const failed = steps.find((s) => s.status === "failed");
      try {
        await supabaseAdmin.from("audit_log").insert({
          order_id: data.orderId, actor_id: context.userId, actor_email: (context as any).claims?.email ?? null,
          action: "whm_provision_failed", category: "system",
          details: { failedStep: failed?.key ?? "unknown", reason: (err as Error).message, username },
        });
      } catch { /* best effort */ }
      return {
        ok: false as const, steps, username, password: "", ip: "", nameservers: [] as string[], loginUrl: "",
        failedStep: failed?.key ?? "unknown", error: (err as Error).message,
      };
    }
  });

// ───────────────────────── Customer-facing reads ─────────────────────────

/** Customer or admin: full cPanel account detail for one order. */
export const whmOrderAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    // RLS: the customer only sees their own credentials row; admins are allowed all.
    const { data: cred } = await context.supabase
      .from("credentials").select("username, control_panel, server_ip, login_url").eq("order_id", data.orderId).maybeSingle();
    if (!cred) return { available: false as const, reason: "no_credentials", account: null };
    if (!(await getWhmConfig())) return { available: false as const, reason: "not_configured", account: null };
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

// ───────────────────────── Live cPanel tools (read-only UAPI) ─────────────────────────

/** Whitelisted, read-only cPanel UAPI calls the customer panel is allowed to run. */
const CPANEL_TOOLS = {
  files: { module: "Fileman", func: "list_files", args: { dir: "public_html", types: "dir|file" } },
  email: { module: "Email", func: "list_pops_with_disk", args: {} },
  databases: { module: "Mysql", func: "list_databases", args: {} },
  dns: { module: "DNS", func: "parse_zone", args: {} },
  ssl: { module: "SSL", func: "installed_hosts", args: {} },
  backups: { module: "Backup", func: "list_backups", args: {} },
  domains: { module: "DomainInfo", func: "list_domains", args: {} },
  ftp: { module: "Ftp", func: "list_ftp_with_disk", args: {} },
} as const;

export type CpanelToolKey = keyof typeof CPANEL_TOOLS;

/** Customer or admin: run one whitelisted, read-only cPanel API call for their own service. */
export const cpanelTool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      orderId: z.string().uuid(),
      tool: z.enum(["files", "email", "databases", "dns", "ssl", "backups", "domains", "ftp"]),
      dir: z.string().max(200).optional().or(z.literal("")),
      zone: z.string().max(200).optional().or(z.literal("")),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: cred } = await context.supabase
      .from("credentials").select("username, control_panel").eq("order_id", data.orderId).maybeSingle();
    if (!cred) return { ok: false as const, tool: data.tool, rows: [] as any[], error: "No credentials on this order yet." };
    if (!/cpanel/i.test(cred.control_panel ?? "")) return { ok: false as const, tool: data.tool, rows: [], error: "This service does not use cPanel." };
    if (!(await getWhmConfig())) return { ok: false as const, tool: data.tool, rows: [], error: "Hosting server link is not configured yet." };

    const spec = CPANEL_TOOLS[data.tool];
    const args: Record<string, string | number> = { ...(spec.args as Record<string, string | number>) };
    if (data.tool === "files" && data.dir) args["dir"] = data.dir;
    if (data.tool === "dns") {
      const { data: acct } = await context.supabase.from("orders").select("domain").eq("id", data.orderId).maybeSingle();
      const zone = data.zone || acct?.domain;
      if (!zone) return { ok: false as const, tool: data.tool, rows: [], error: "No domain on this service." };
      args["zone"] = zone;
    }

    try {
      const out = await cpanelUapi<any>(cred.username, spec.module, spec.func, args);
      const rows = Array.isArray(out) ? out : Array.isArray(out?.payload) ? out.payload : out ? [out] : [];
      return { ok: true as const, tool: data.tool, rows, error: null as string | null };
    } catch (err) {
      return { ok: false as const, tool: data.tool, rows: [] as any[], error: (err as Error).message };
    }
  });

// ───────────────────────── Admin account actions ─────────────────────────

/** Admin-only: rotate the real cPanel password on the server and in our records. */
export const whmChangePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ orderId: z.string().uuid(), password: z.string().min(8).max(120).optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);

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
    await assertAdmin(context);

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
