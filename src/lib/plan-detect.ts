import { PLANS, type Plan, inr } from "@/lib/plans";

export type PlanMatch = { plan: Plan; reason: string };

/** Heuristic: detect budget (₹/rs/rupees numbers) and category keywords in user text. */
export function detectPlanFromText(text: string): PlanMatch | null {
  const t = text.toLowerCase();

  // Budget: "under 500", "500 tak", "budget 800", "₹1500", "rs 999"
  let budget: number | null = null;
  const mRange = t.match(/(?:under|below|tak|max|budget|around|upto|up to)\s*(?:₹|rs\.?|inr)?\s*(\d{2,6})/);
  const mCurrency = t.match(/(?:₹|rs\.?|inr)\s*(\d{2,6})/);
  const mBare = t.match(/\b(\d{3,5})\s*(?:rs|rupees|inr|\/mo|month)?\b/);
  const raw = mRange?.[1] ?? mCurrency?.[1] ?? mBare?.[1];
  if (raw) budget = parseInt(raw, 10);

  // Category
  const wantsVps = /\b(vps|kvm|root|ssh|dedicated cpu|game server)\b/.test(t);
  const wantsShared = /\b(shared|cpanel|blog|portfolio|wordpress|starter)\b/.test(t);
  const wantsCloud = /\b(cloud|litespeed|nvme|business|storm|titan|nimbus)\b/.test(t);

  const pool: Plan[] = PLANS.filter((p) => {
    if (wantsVps) return p.category === "vps";
    if (wantsCloud) return p.category === "cloud";
    if (wantsShared) return p.category === "shared";
    return true;
  });

  if (!wantsVps && !wantsShared && !wantsCloud && budget == null) return null;

  // Filter by budget if provided; pick highest tier within budget, else cheapest in pool.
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

  return { plan: chosen, reason: parts.join(", ") || "based on your message" };
}
