// Shulker Reseller API v1 helper (server-only).
// Base: https://shulker.in/api/reseller-v1/  ·  Auth: reseller_token (JSON body on POST).
// Config source of truth: `integration_settings` row `shulker` (admin-managed via the UI),
// falling back to the SHULKER_RESELLER_TOKEN / SHULKER_BASE_URL secrets.

export type ShulkerConfig = { token: string; baseUrl: string; source: "database" | "secrets" };

const DEFAULT_BASE_URL = "https://shulker.in/api/reseller-v1/";

function cleanBase(url: string) {
  const u = url.trim() || DEFAULT_BASE_URL;
  return u.endsWith("/") ? u : `${u}/`;
}

/** Env-only config (sync). Prefer `getShulkerConfig()` which also reads admin settings. */
export function readShulkerConfig(): ShulkerConfig | null {
  const token = process.env["SHULKER_RESELLER_TOKEN"];
  if (!token) return null;
  return { token, baseUrl: cleanBase(process.env["SHULKER_BASE_URL"] ?? DEFAULT_BASE_URL), source: "secrets" };
}

/** Admin-saved config first, secrets as fallback. */
export async function getShulkerConfig(): Promise<ShulkerConfig | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("integration_settings").select("value").eq("key", "shulker").maybeSingle();
    const v = (data?.value ?? {}) as Record<string, string>;
    if (v["token"]) {
      return { token: v["token"], baseUrl: cleanBase(v["baseUrl"] ?? DEFAULT_BASE_URL), source: "database" };
    }
  } catch {
    /* fall through to secrets */
  }
  return readShulkerConfig();
}

/** Error carrying whether a retry is sensible (gateway/network hiccup). */
export class ShulkerError extends Error {
  transient: boolean;
  status: number | null;
  constructor(message: string, opts: { transient?: boolean; status?: number | null } = {}) {
    super(message);
    this.name = "ShulkerError";
    this.transient = opts.transient ?? false;
    this.status = opts.status ?? null;
  }
}

const READ_ONLY_ACTIONS = new Set(["list_services", "list_regions", "list_tiers", "info"]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Single entry point: every call carries the action + reseller_token.
 * IMPORTANT: shulker.in only accepts `application/x-www-form-urlencoded`
 * (a JSON body is answered with "Missing reseller_token parameter").
 * Read-only actions auto-retry on gateway errors (502/503/504) and network blips.
 */
export async function shulkerCall<T = any>(
  action: string,
  params: Record<string, string | number | boolean | undefined> = {},
  cfg?: ShulkerConfig | null,
  opts: { retries?: number } = {},
): Promise<T> {
  const c = cfg ?? (await getShulkerConfig());
  if (!c) throw new ShulkerError("Shulker reseller is not configured. Save the reseller token in Admin → WHM server.");

  const form = new URLSearchParams();
  form.set("action", action);
  form.set("reseller_token", c.token);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") form.set(k, String(v));
  }

  const retries = opts.retries ?? (READ_ONLY_ACTIONS.has(action) ? 3 : 0);
  let lastErr: ShulkerError | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleep(1500 * attempt);
    try {
      return await shulkerOnce<T>(action, form, c);
    } catch (err) {
      lastErr = err instanceof ShulkerError ? err : new ShulkerError((err as Error).message);
      if (!lastErr.transient) throw lastErr;
    }
  }
  throw lastErr ?? new ShulkerError("Shulker request failed");
}

async function shulkerOnce<T>(action: string, form: URLSearchParams, c: ShulkerConfig): Promise<T> {
  let res: Response;
  try {
    res = await fetch(c.baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: form.toString(),
      signal: AbortSignal.timeout(120_000),
    });
  } catch (err) {
    throw new ShulkerError(`Could not reach Shulker at ${c.baseUrl} — ${(err as Error).message}`, { transient: true });
  }

  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    const transient = res.status >= 500;
    throw new ShulkerError(
      transient
        ? `Shulker's own servers are busy right now (HTTP ${res.status}) while running “${action}”.`
        : `Shulker returned a non-JSON response (HTTP ${res.status}).`,
      { transient, status: res.status },
    );
  }

  if (json?.success === false) throw new ShulkerError(json?.message || json?.error || "Shulker request failed", { status: res.status });
  if (!res.ok) throw new ShulkerError(json?.message || `Shulker HTTP ${res.status}`, { transient: res.status >= 500, status: res.status });

  return json as T;
}


/** Unwrap the common `{ success, message, data }` envelope. */
export function shulkerData<T = any>(res: any): T {
  return (res?.data ?? res) as T;
}

/** Throws unless the caller's staff role includes server access. */
export async function assertShulkerAdmin(context: any) {
  const { assertCapability } = await import("@/lib/admin-roles");
  await assertCapability(context.supabase, context.userId, "whm");
}

/** Best-effort field picker across provider response shapes. */
export function pickField(obj: any, keys: string[]): string {
  for (const k of keys) {
    const v = obj?.[k];
    if (v !== undefined && v !== null && String(v) !== "") return String(v);
  }
  return "";
}
