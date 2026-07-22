import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { DEFAULT_PLAN_RULES, loadPlanRules, resetPlanRules, savePlanRules, type PlanRules } from "@/lib/plan-rules";
import { detectPlanFromText } from "@/lib/plan-detect";
import { ArrowLeft, Save, RotateCcw, Sparkles } from "lucide-react";
import { inr } from "@/lib/plans";

export const Route = createFileRoute("/_authenticated/plan-rules")({
  head: () => ({ meta: [{ title: "Plan Detection Rules — HyperHost Admin" }] }),
  component: PlanRulesPage,
});

type Category = keyof PlanRules["categoryKeywords"];

function PlanRulesPage() {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [rules, setRules] = useState<PlanRules>(DEFAULT_PLAN_RULES);
  const [saved, setSaved] = useState(false);
  const [testInput, setTestInput] = useState("Mujhe VPS chahiye budget 1500 tak");
  const [testResult, setTestResult] = useState<ReturnType<typeof detectPlanFromText>>(null);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) { setIsAdmin(false); return; }
      const { data: ok } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      setIsAdmin(!!ok);
      if (ok) setRules(loadPlanRules());
    })();
  }, []);

  function updateCategory(cat: Category, raw: string) {
    const list = raw.split(",").map((s) => s.trim()).filter(Boolean);
    setRules((r) => ({ ...r, categoryKeywords: { ...r.categoryKeywords, [cat]: list } }));
  }

  function persist() {
    savePlanRules(rules);
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  }

  function reset() {
    if (!confirm("Reset detection rules to defaults?")) return;
    resetPlanRules();
    setRules(DEFAULT_PLAN_RULES);
  }

  function runTest() {
    // savePlanRules first so detectPlanFromText sees current draft
    savePlanRules(rules);
    setTestResult(detectPlanFromText(testInput));
  }

  if (isAdmin === null) return <div className="min-h-screen bg-background"><SiteNav /><div className="p-20 text-center text-ink-mute">Checking access…</div></div>;
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <SiteNav />
        <div className="mx-auto max-w-md p-16 text-center">
          <p className="text-sm text-ink-mute">Admin only.</p>
          <button onClick={() => navigate({ to: "/auth" })} className="mt-4 rounded-lg bg-brand-dark px-4 py-2 text-sm font-semibold text-white">Sign in</button>
        </div>
      </div>
    );
  }

  const cats: { key: Category; label: string; help: string }[] = [
    { key: "vps", label: "VPS", help: "Comma-separated. Match VPS-focused keywords." },
    { key: "shared", label: "Shared Hosting", help: "Match shared / cPanel keywords." },
    { key: "cloud", label: "Cloud Hosting", help: "Match NVMe / LiteSpeed / cloud keywords." },
  ];

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-4xl px-6 py-10 lg:px-8">
        <Link to="/_authenticated/admin" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
          <ArrowLeft className="size-3.5" /> Back to Admin
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand-dark">Plan Detection Rules</h1>
        <p className="mt-1 text-sm text-ink-mute">
          HyperBot user ke message se plan detect karta hai. Yahan se keywords aur budget range change karein — code touch kiye bina.
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {cats.map((c) => (
            <div key={c.key} className="rounded-2xl border border-hairline bg-white p-4">
              <div className="text-xs font-bold uppercase tracking-wide text-ink-mute">{c.label}</div>
              <textarea
                value={rules.categoryKeywords[c.key].join(", ")}
                onChange={(e) => updateCategory(c.key, e.target.value)}
                rows={5}
                className="mt-2 w-full resize-none rounded-lg border border-hairline bg-surface-muted/40 px-3 py-2 text-sm text-ink outline-none focus:border-brand"
              />
              <p className="mt-1 text-[10.5px] text-ink-mute">{c.help}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {rules.categoryKeywords[c.key].map((k) => (
                  <span key={k} className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand-dark">{k}</span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-hairline bg-white p-4">
            <div className="text-xs font-bold uppercase tracking-wide text-ink-mute">Budget range (₹)</div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <label className="text-xs">
                <span className="text-ink-mute">Minimum</span>
                <input
                  type="number" min={1} value={rules.budgetMin}
                  onChange={(e) => setRules({ ...rules, budgetMin: parseInt(e.target.value || "0", 10) || 0 })}
                  className="mt-1 w-full rounded-lg border border-hairline bg-white px-2 py-1.5 text-sm outline-none focus:border-brand"
                />
              </label>
              <label className="text-xs">
                <span className="text-ink-mute">Maximum</span>
                <input
                  type="number" min={1} value={rules.budgetMax}
                  onChange={(e) => setRules({ ...rules, budgetMax: parseInt(e.target.value || "0", 10) || 0 })}
                  className="mt-1 w-full rounded-lg border border-hairline bg-white px-2 py-1.5 text-sm outline-none focus:border-brand"
                />
              </label>
            </div>
            <p className="mt-2 text-[11px] text-ink-mute">
              Sirf is range ke andar aane wale numbers ko budget maana jayega (spam/phone-number matches se bachaata hai).
            </p>
          </div>

          <div className="rounded-2xl border border-brand/20 bg-brand/5 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand">
              <Sparkles className="size-3.5" /> Test detection
            </div>
            <textarea
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              rows={2}
              className="mt-2 w-full resize-none rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink outline-none focus:border-brand"
              placeholder="Try: 'VPS chahiye budget 1500 tak' or 'cheap shared hosting'"
            />
            <button
              onClick={runTest}
              className="mt-2 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-brand"
            >
              Run test
            </button>
            {testResult && (
              <div className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs">
                <div className="font-bold text-emerald-900">Match: {testResult.plan.name}</div>
                <div className="text-emerald-800">
                  {testResult.plan.category.toUpperCase()} · {inr(testResult.plan.priceInr)}/mo
                </div>
                <div className="mt-1 text-emerald-700">Reason: {testResult.reason}</div>
              </div>
            )}
            {testResult === null && (
              <div className="mt-3 text-[11px] text-ink-mute">Result yahan dikhega.</div>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button onClick={reset} className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
            <RotateCcw className="size-4" /> Reset defaults
          </button>
          <button onClick={persist} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:brightness-110">
            <Save className="size-4" /> {saved ? "Saved ✓" : "Save rules"}
          </button>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
