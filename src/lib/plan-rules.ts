// Editable plan-detection rules — admin can tune from /plan-rules without touching code.
import type { PlanCategory } from "@/lib/plans";

export type PlanRules = {
  categoryKeywords: Record<PlanCategory, string[]>;
  budgetMin: number;
  budgetMax: number;
};

export const DEFAULT_PLAN_RULES: PlanRules = {
  categoryKeywords: {
    vps: ["vps", "kvm", "root", "ssh", "dedicated cpu", "game server"],
    shared: ["shared", "cpanel", "blog", "portfolio", "wordpress", "starter"],
    cloud: ["cloud", "litespeed", "nvme", "business", "storm", "titan", "nimbus"],
  },
  budgetMin: 49,
  budgetMax: 20000,
};

const KEY = "hh_plan_rules_v1";

export function loadPlanRules(): PlanRules {
  if (typeof window === "undefined") return DEFAULT_PLAN_RULES;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PLAN_RULES;
    const parsed = JSON.parse(raw) as Partial<PlanRules>;
    return {
      categoryKeywords: {
        vps: parsed.categoryKeywords?.vps ?? DEFAULT_PLAN_RULES.categoryKeywords.vps,
        shared: parsed.categoryKeywords?.shared ?? DEFAULT_PLAN_RULES.categoryKeywords.shared,
        cloud: parsed.categoryKeywords?.cloud ?? DEFAULT_PLAN_RULES.categoryKeywords.cloud,
      },
      budgetMin: parsed.budgetMin ?? DEFAULT_PLAN_RULES.budgetMin,
      budgetMax: parsed.budgetMax ?? DEFAULT_PLAN_RULES.budgetMax,
    };
  } catch { return DEFAULT_PLAN_RULES; }
}

export function savePlanRules(rules: PlanRules) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY, JSON.stringify(rules)); } catch { /* ignore */ }
}

export function resetPlanRules() {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}
