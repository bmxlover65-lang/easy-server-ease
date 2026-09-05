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

/**
 * Single entry point: every call carries the action + reseller_token.
 * IMPORTANT: shulker.in only accepts `application/x-www-form-urlencoded`
 * (a JSON body is answered with "Missing reseller_token parameter").
 */
export async function shulkerCall<T = any>(
  action: string,
  params: Record<string, string | number | boolean | undefined> = {},
  cfg?: ShulkerConfig | null,
): Promise<T> {
  const c = cfg ?? (await getShulkerConfig());
  if (!c) throw new Error("Shulker reseller is not configured. Save the reseller token in Admin → WHM server.");

  const form = new URLSearchParams();
  form.set("action", action);
  form.set("reseller_token", c.token);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") form.set(k, String(v));
  }

  let res: Response;
  try {
    res = await fetch(c.baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: form.toString(),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    throw new Error(`Could not reach Shulker at ${c.baseUrl} — ${(err as Error).message}`);
  }

  const text = await res.text();
  let json: any;
  try { json = JSON.parse(text); } catch { throw new Error(`Shulker returned a non-JSON response (HTTP ${res.status}).`); }

  if (json?.success === false) throw new Error(json?.message || json?.error || "Shulker request failed");
  if (!res.ok) throw new Error(json?.message || `Shulker HTTP ${res.status}`);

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
