// Lightweight client-side analytics + latest plan intent from HyperBot.
// Everything is stored in localStorage — admin dashboard reads the same store.

export type EventType =
  | "wa_open"          // WhatsApp FAB opened
  | "wa_template"      // Quick template clicked
  | "wa_send"          // Default "Start WhatsApp chat" clicked
  | "bot_open"         // HyperBot opened
  | "bot_recommend";   // HyperBot detected a plan intent

export type TrackedEvent = {
  id: string;
  type: EventType;
  label: string;
  meta?: Record<string, unknown>;
  ts: number;
};

export type PlanIntent = {
  planId: string;
  planName: string;
  category: string;
  priceInr: number;
  budget: number | null;
  reason: string;
  ts: number;
};

const E_KEY = "hh_events_v1";
const I_KEY = "hh_last_plan_intent_v1";
const MAX_EVENTS = 500;
const INTENT_TTL_MS = 60 * 60 * 1000; // 1h freshness

function isBrowser() { return typeof window !== "undefined"; }

export function trackEvent(type: EventType, label: string, meta?: Record<string, unknown>) {
  if (!isBrowser()) return;
  try {
    const raw = window.localStorage.getItem(E_KEY);
    const list = raw ? (JSON.parse(raw) as TrackedEvent[]) : [];
    list.unshift({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, type, label, meta, ts: Date.now() });
    window.localStorage.setItem(E_KEY, JSON.stringify(list.slice(0, MAX_EVENTS)));
  } catch { /* ignore */ }
}

export function loadEvents(): TrackedEvent[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(E_KEY);
    return raw ? (JSON.parse(raw) as TrackedEvent[]) : [];
  } catch { return []; }
}

export function clearEvents() {
  if (!isBrowser()) return;
  try { window.localStorage.removeItem(E_KEY); } catch { /* ignore */ }
}

export function savePlanIntent(intent: PlanIntent) {
  if (!isBrowser()) return;
  try { window.localStorage.setItem(I_KEY, JSON.stringify(intent)); } catch { /* ignore */ }
}

export function loadPlanIntent(): PlanIntent | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(I_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlanIntent;
    if (!parsed?.ts || Date.now() - parsed.ts > INTENT_TTL_MS) return null;
    return parsed;
  } catch { return null; }
}

export function clearPlanIntent() {
  if (!isBrowser()) return;
  try { window.localStorage.removeItem(I_KEY); } catch { /* ignore */ }
}
