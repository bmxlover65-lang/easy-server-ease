// WHM / cPanel API v1 helper (server-only).
// Auth: `Authorization: whm <user>:<api-token>` — see https://api.docs.cpanel.net/whm/tokens
// Secrets: WHM_HOST (hostname or IP), WHM_USER (usually `root`), WHM_API_TOKEN, WHM_PORT (optional, default 2087)

export type WhmConfig = { host: string; user: string; token: string; port: string };

export function readWhmConfig(): WhmConfig | null {
  const host = process.env["WHM_HOST"];
  const user = process.env["WHM_USER"];
  const token = process.env["WHM_API_TOKEN"];
  if (!host || !user || !token) return null;
  return { host: host.replace(/^https?:\/\//, "").replace(/\/+$/, ""), user, token, port: process.env["WHM_PORT"] ?? "2087" };
}

export async function whmCall<T = any>(
  fn: string,
  params: Record<string, string | number | undefined> = {},
  cfg?: WhmConfig | null,
): Promise<T> {
  const c = cfg ?? readWhmConfig();
  if (!c) throw new Error("WHM is not configured. Add WHM_HOST, WHM_USER and WHM_API_TOKEN in project secrets.");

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
