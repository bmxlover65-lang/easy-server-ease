import { AVAILABLE_PLANS, type Plan, inr } from "@/lib/plans";
import { loadPlanRules } from "@/lib/plan-rules";

export type PlanMatch = { plan: Plan; reason: string; budget: number | null };

function containsAny(text: string, keywords: string[]) {
  return keywords.some((kw) => {
    const k = kw.trim().toLowerCase();
    if (!k) return false;
    return new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text);
  });
}

/** Heuristic: detect budget (₹/rs/rupees numbers) and category keywords in user text. */
export function detectPlanFromText(text: string): PlanMatch | null {
  const t = text.toLowerCase();
  const rules = loadPlanRules();

  // Budget: "under 500", "500 tak", "budget 800", "₹1500", "rs 999"
  let budget: number | null = null;
  const mRange = t.match(/(?:under|below|tak|max|budget|around|upto|up to)\s*(?:₹|rs\.?|inr)?\s*(\d{2,6})/);
  const mCurrency = t.match(/(?:₹|rs\.?|inr)\s*(\d{2,6})/);
  const mBare = t.match(/\b(\d{3,5})\s*(?:rs|rupees|inr|\/mo|month)?\b/);
  const raw = mRange?.[1] ?? mCurrency?.[1] ?? mBare?.[1];
  if (raw) {
    const n = parseInt(raw, 10);
    if (n >= rules.budgetMin && n <= rules.budgetMax) budget = n;
  }

  const wantsVps = containsAny(t, rules.categoryKeywords.vps);
  const wantsShared = containsAny(t, rules.categoryKeywords.shared);
  const wantsCloud = containsAny(t, rules.categoryKeywords.cloud);

  const pool: Plan[] = AVAILABLE_PLANS.filter((p) => {
    if (wantsVps) return p.category === "vps";
    if (wantsCloud) return p.category === "cloud";
    if (wantsShared) return p.category === "shared";
    return true;
  });

  if (!wantsVps && !wantsShared && !wantsCloud && budget == null) return null;

  let candidates = pool;
  if (budget != null) {
    const within = pool.filter((p) => p.priceInr <= budget!);
    candidates = within.length ? within : [pool.slice().sort((a, b) => a.priceInr - b.priceInr)[0]!];
  }
  const chosen = candidates.slice().sort((a, b) => b.priceInr - a.priceInr)[0];
  if (!chosen) return null;

  const parts: string[] = [];
  if (wantsVps) parts.push("VPS need");
  else if (wantsCloud) parts.push("cloud hosting need");
  else if (wantsShared) parts.push("shared hosting need");
  if (budget != null) parts.push(`budget ≈ ${inr(budget)}`);

  return { plan: chosen, reason: parts.join(", ") || "based on your message", budget };
}
