// WHM / cPanel API v1 helper (server-only).
// Auth: `Authorization: whm <user>:<api-token>` — see https://api.docs.cpanel.net/whm/tokens
// Config source of truth: `integration_settings` row `whm` (admin-managed via the UI),
// falling back to the WHM_HOST / WHM_USER / WHM_API_TOKEN / WHM_PORT secrets.

export type WhmConfig = { host: string; user: string; token: string; port: string; source: "database" | "secrets" };

function cleanHost(host: string) {
  return host.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "").replace(/:\d+$/, "");
}

/** Env-only config (sync). Prefer `getWhmConfig()` which also reads admin settings. */
export function readWhmConfig(): WhmConfig | null {
  const host = process.env["WHM_HOST"];
  const user = process.env["WHM_USER"];
  const token = process.env["WHM_API_TOKEN"];
  if (!host || !user || !token) return null;
  return { host: cleanHost(host), user, token, port: process.env["WHM_PORT"] ?? "2087", source: "secrets" };
}

/** Admin-saved config first, secrets as fallback. */
export async function getWhmConfig(): Promise<WhmConfig | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("integration_settings").select("value").eq("key", "whm").maybeSingle();
    const v = (data?.value ?? {}) as Record<string, string>;
    const host = v["host"], user = v["user"], token = v["token"];
    if (host && user && token) {
      return { host: cleanHost(host), user, token, port: String(v["port"] || "2087"), source: "database" };
    }
  } catch {
    /* fall through to secrets */
  }
  return readWhmConfig();
}

export async function whmCall<T = any>(
  fn: string,
  params: Record<string, string | number | undefined> = {},
  cfg?: WhmConfig | null,
): Promise<T> {
  const c = cfg ?? (await getWhmConfig());
  if (!c) throw new Error("WHM is not configured. Add the hostname, WHM user and API token in Admin → WHM server.");


  const url = new URL(`https://${c.host}:${c.port}/json-api/${fn}`);
  url.searchParams.set("api.version", "1");
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: "GET",
      headers: { Authorization: `whm ${c.user}:${c.token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(25_000),
    });
  } catch (err) {
    throw new Error(`Could not reach WHM at ${c.host}:${c.port} — ${(err as Error).message}`);
  }

  const text = await res.text();
  let json: any;
  try { json = JSON.parse(text); } catch { throw new Error(`WHM returned a non-JSON response (HTTP ${res.status}).`); }

  // WHM v1 error envelopes
  const meta = json?.metadata;
  if (meta && Number(meta.result) === 0) throw new Error(meta.reason || "WHM request failed");
  if (json?.status !== undefined && Number(json.status) === 0) throw new Error(json.statusmsg || "WHM request failed");
  if (!res.ok) throw new Error(`WHM HTTP ${res.status}`);

  return json as T;
}

/** cPanel usernames: max 16 chars, lowercase alnum, must not start with a digit or `test`. */
export function suggestCpanelUsername(domain: string, seed = ""): string {
  const base = (domain || seed || "user")
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/[^a-z0-9]/g, "")
    .replace(/^[0-9]+/, "")
    .replace(/^test/, "hh");
  const trimmed = (base || "hh").slice(0, 10);
  const suffix = Math.random().toString(36).replace(/[^a-z0-9]/g, "").slice(0, 4) || "0000";
  return `${trimmed}${suffix}`.slice(0, 16);
}

export function strongPassword(len = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const sym = "!@#$%^*_-+=";
  const all = upper + lower + digits + sym;
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
  let out = pick(upper) + pick(lower) + pick(digits) + pick(sym);
  for (let i = out.length; i < len; i++) out += pick(all);
  return out.split("").sort(() => Math.random() - 0.5).join("");
}

export function bytesFromMb(mb: number | string | null | undefined): number | null {
  if (mb === null || mb === undefined || mb === "unlimited" || mb === "") return null;
  const n = Number(mb);
  return Number.isFinite(n) ? n : null;
}

export async function notifyTelegram(text: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const chatId = process.env["TELEGRAM_ADMIN_CHAT_ID"] ?? "1896145195";
  if (!token) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
  } catch (err) { console.error("telegram notify failed", err); }
}

/** Normalizes a WHM `accountsummary` record into the shape the UI renders. */
export function normalizeAccount(acct: any) {
  const num = (v: any) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
  const diskUsedMb = num(acct?.diskused);
  const diskLimitMb = acct?.disklimit === "unlimited" ? null : num(acct?.disklimit);
  const bwUsedBytes = num(acct?.totalbytes ?? acct?.bwusage);
  const bwLimitMb = acct?.bwlimit === "unlimited" ? null : num(acct?.bwlimit);
  return {
    user: acct?.user ?? "",
    domain: acct?.domain ?? "",
    email: acct?.email ?? "",
    plan: acct?.plan ?? "",
    ip: acct?.ip ?? "",
    suspended: Boolean(Number(acct?.suspended ?? 0)),
    suspendReason: acct?.suspendreason ?? "",
    startDate: acct?.startdate ?? "",
    unixStartDate: num(acct?.unix_startdate),
    shell: acct?.shell ?? "",
    theme: acct?.theme ?? "",
    partition: acct?.partition ?? "",
    maxAddons: acct?.maxaddons ?? "0",
    maxParked: acct?.maxparked ?? "0",
    maxSub: acct?.maxsub ?? "0",
    maxSql: acct?.maxsql ?? "0",
    maxPop: acct?.maxpop ?? "0",
    maxFtp: acct?.maxftp ?? "0",
    maxLists: acct?.maxlst ?? "0",
    inodesUsed: num(acct?.inodesused),
    inodesLimit: acct?.inodeslimit === "unlimited" ? null : num(acct?.inodeslimit),
    diskUsedMb, diskLimitMb,
    bwUsedMb: bwUsedBytes === null ? null : Math.round(bwUsedBytes / 1024 / 1024),
    bwLimitMb,
    backup: Boolean(Number(acct?.backup ?? 0)),
    hasCgi: Boolean(Number(acct?.hascgi ?? 0)),
    isLocked: Boolean(Number(acct?.is_locked ?? 0)),
    maxEmailPerHour: acct?.max_email_per_hour ?? null,
    outgoingMailSuspended: Boolean(Number(acct?.outgoing_mail_suspended ?? 0)),
  };
}

/**
 * Runs a cPanel UAPI (apiversion 3) call for one account, proxied through WHM's `cpanel` function.
 * https://api.docs.cpanel.net/whm/introduction/  ·  https://api.docs.cpanel.net/cpanel/introduction/
 */
export async function cpanelUapi<T = any>(
  user: string,
  moduleName: string,
  func: string,
  args: Record<string, string | number | undefined> = {},
  cfg?: WhmConfig | null,
): Promise<T> {
  const prefixed: Record<string, string | number | undefined> = {
    cpanel_jsonapi_user: user,
    cpanel_jsonapi_apiversion: 3,
    cpanel_jsonapi_module: moduleName,
    cpanel_jsonapi_func: func,
  };
  for (const [k, v] of Object.entries(args)) prefixed[k] = v;

  const res = await whmCall<any>("cpanel", prefixed, cfg);
  const result = res?.result ?? res?.data?.result ?? res?.data ?? res;
  const errors = result?.errors;
  if (Array.isArray(errors) && errors.length) throw new Error(String(errors[0]));
  if (result?.status !== undefined && Number(result.status) === 0) {
    throw new Error(result?.error || (Array.isArray(result?.messages) ? result.messages[0] : "cPanel request failed"));
  }
  return (result?.data ?? result) as T;
}

/** Throws unless the caller has the admin role (uses the caller's RLS-scoped client). */
export async function assertAdmin(context: any) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Forbidden: admin only");
}

/** Whitelisted, read-only cPanel UAPI calls the customer panel is allowed to run. */
export const CPANEL_TOOLS = {
  files: { module: "Fileman", func: "list_files", args: { dir: "public_html", types: "dir|file" } },
  email: { module: "Email", func: "list_pops_with_disk", args: {} },
  databases: { module: "Mysql", func: "list_databases", args: {} },
  dns: { module: "DNS", func: "parse_zone", args: {} },
  ssl: { module: "SSL", func: "installed_hosts", args: {} },
  backups: { module: "Backup", func: "list_backups", args: {} },
  domains: { module: "DomainInfo", func: "list_domains", args: {} },
  ftp: { module: "Ftp", func: "list_ftp_with_disk", args: {} },
} as const;
