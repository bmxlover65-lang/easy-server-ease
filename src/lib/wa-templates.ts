// Local WhatsApp templates + default message persistence (browser only).
export type WaTemplate = { id: string; label: string; msg: string };

const T_KEY = "hh_wa_templates_v1";
const D_KEY = "hh_wa_default_msg_v1";

export const DEFAULT_WA_MSG = "Hi HyperHost 👋, I need help with hosting/VPS.";

export const DEFAULT_TEMPLATES: WaTemplate[] = [
  { id: "buy-vps", label: "🚀 Buy VPS", msg: "Hi HyperHost, I want to buy a VPS plan. Please guide me." },
  { id: "shared", label: "🌐 Shared Hosting", msg: "Hi HyperHost, I'm interested in shared hosting. Kaunsa plan best rahega?" },
  { id: "payment", label: "💳 Payment help", msg: "Hi HyperHost, mujhe payment/UPI ke baare mein help chahiye." },
  { id: "dns", label: "🛠️ DNS / Setup", msg: "Hi HyperHost, mujhe DNS / nameserver setup mein help chahiye." },
];

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

export const loadTemplates = () => safeGet<WaTemplate[]>(T_KEY, DEFAULT_TEMPLATES);
export const saveTemplates = (list: WaTemplate[]) => safeSet(T_KEY, list);
export const loadDefaultMsg = () => safeGet<string>(D_KEY, DEFAULT_WA_MSG);
export const saveDefaultMsg = (msg: string) => safeSet(D_KEY, msg);

export const WHATSAPP_NUMBER = "919065210128";
export const WHATSAPP_DISPLAY = "+91 90652 10128";

/** Correct wa.me deep link — encodes text once, no `+` for spaces (uses %20). */
export function waLink(msg: string) {
  const text = encodeURIComponent(msg ?? "").replace(/%20/g, "%20");
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`;
}

// -------- Import / Export bundle --------

export type WaBundle = {
  version: 1;
  defaultMsg: string;
  templates: WaTemplate[];
  exportedAt: string;
};

export function exportBundle(): WaBundle {
  return {
    version: 1,
    defaultMsg: loadDefaultMsg(),
    templates: loadTemplates(),
    exportedAt: new Date().toISOString(),
  };
}

export function importBundle(json: unknown): { templates: WaTemplate[]; defaultMsg: string } {
  const b = json as Partial<WaBundle> & { templates?: unknown; defaultMsg?: unknown };
  if (!b || typeof b !== "object") throw new Error("Invalid file — expected a JSON object.");
  if (!Array.isArray(b.templates)) throw new Error("Missing 'templates' array.");
  const templates: WaTemplate[] = b.templates
    .filter((t): t is WaTemplate => !!t && typeof t === "object" && typeof (t as any).label === "string" && typeof (t as any).msg === "string")
    .map((t, i) => ({ id: (t as any).id ?? `imp-${Date.now()}-${i}`, label: (t as any).label, msg: (t as any).msg }));
  const defaultMsg = typeof b.defaultMsg === "string" && b.defaultMsg.trim() ? b.defaultMsg : DEFAULT_WA_MSG;
  saveTemplates(templates);
  saveDefaultMsg(defaultMsg);
  return { templates, defaultMsg };
}
