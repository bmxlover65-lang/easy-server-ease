import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Server, Globe, Cloud, ArrowRight, Sparkles } from "lucide-react";
import { AVAILABLE_PLANS, inr, type Plan } from "@/lib/plans";

type Need = "starter" | "business" | "developer" | "enterprise";

const NEEDS: { id: Need; icon: typeof Server; label: string; sub: string; cat: Plan["category"]; }[] = [
  { id: "starter",    icon: Globe,  label: "Personal / Blog",     sub: "1 site · low traffic",      cat: "shared" },
  { id: "business",   icon: Cloud,  label: "Business Website",    sub: "Fast NVMe · SSL · backups", cat: "cloud"  },
  { id: "developer",  icon: Server, label: "App / VPS",           sub: "Root SSH · custom stack",   cat: "vps"    },
  { id: "enterprise", icon: Sparkles, label: "High-traffic Store",sub: "Scale · priority support",  cat: "cloud"  },
];

const BUDGETS = [199, 499, 999, 2000];

export function QuickPlanMatch() {
  const [need, setNeed] = useState<Need>("business");
  const [budget, setBudget] = useState<number>(499);

  const match = useMemo(() => {
    const target = NEEDS.find((n) => n.id === need)!;
    const pool = AVAILABLE_PLANS.filter((p) => p.category === target.cat && p.priceInr <= budget);
    if (pool.length === 0) {
      // Fallback: cheapest in category
      return AVAILABLE_PLANS.filter((p) => p.category === target.cat).sort((a, b) => a.priceInr - b.priceInr)[0];
    }
    // Prefer popular, else highest under budget
    const popular = pool.find((p) => p.popular);
    return popular ?? pool.sort((a, b) => b.priceInr - a.priceInr)[0];
  }, [need, budget]);

  return (
    <section className="relative -mt-6 sm:-mt-10 lg:-mt-14">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-3xl border border-hairline bg-white p-5 shadow-[0_30px_60px_-30px_oklch(0.22_0.05_265/0.35)] sm:p-7 lg:p-8">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand/5 blur-3xl" />
          <div className="pointer-events-none absolute -left-16 -bottom-16 h-56 w-56 rounded-full bg-brand-accent/10 blur-3xl" />

          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="eyebrow inline-flex items-center gap-2">
                <Sparkles className="size-3.5" /> Quick plan match
              </div>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-brand-dark sm:text-3xl">
                Find your plan in <span className="serif-accent text-brand">10 seconds</span>
              </h2>
            </div>
            <Link
              to="/plan-finder"
              className="group inline-flex items-center gap-1 self-start text-sm font-bold text-brand hover:text-brand-dark max-md:min-h-11 sm:self-end"
            >
              Advanced finder
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="relative mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8">
            {/* Selectors */}
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-mute">
                  1 · What are you hosting?
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {NEEDS.map((n) => {
                    const active = need === n.id;
                    const Icon = n.icon;
                    return (
                      <button
                        key={n.id}
                        onClick={() => setNeed(n.id)}
                        className={`group flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-all duration-200 ${
                          active
                            ? "border-brand bg-brand/[0.06] shadow-brand"
                            : "border-hairline bg-white hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
                        }`}
                      >
                        <span
                          className={`grid size-8 place-items-center rounded-lg transition-colors ${
                            active ? "bg-brand text-white" : "bg-surface-muted text-brand group-hover:bg-brand group-hover:text-white"
                          }`}
                        >
                          <Icon className="size-4" strokeWidth={2.2} />
                        </span>
                        <div className="text-[13px] font-bold leading-tight text-brand-dark">{n.label}</div>
                        <div className="text-[10.5px] leading-tight text-ink-mute">{n.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-mute">
                    2 · Monthly budget
                  </div>
                  <div className="font-mono text-sm font-black text-brand-dark">≤ {inr(budget)}</div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {BUDGETS.map((b) => (
                    <button
                      key={b}
                      onClick={() => setBudget(b)}
                      className={`rounded-lg border px-2 py-2 text-xs font-bold transition-all ${
                        budget === b
                          ? "border-brand bg-brand text-white"
                          : "border-hairline bg-white text-ink-soft hover:border-brand/40 hover:text-brand-dark"
                      }`}
                    >
                      ≤{inr(b)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Result */}
            <div className="relative overflow-hidden rounded-2xl border border-brand/20 bg-gradient-to-br from-brand-dark to-[oklch(0.16_0.05_265)] p-5 text-white sm:p-6">
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.14]"
                style={{
                  backgroundImage: "radial-gradient(oklch(0.78 0.13 230 / 0.6) 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              />
              <div className="relative flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-white/50">
                <span>// match.suggested</span>
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <span className="size-1.5 rounded-full bg-emerald-400" /> Best fit
                </span>
              </div>

              {match ? (
                <>
                  <div className="relative mt-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-brand-accent">
                      {match.category === "vps" ? "Cloud VPS" : match.category === "cloud" ? "NVMe Cloud" : "cPanel Shared"}
                    </div>
                    <div className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{match.name}</div>
                    <div className="mt-1 text-sm text-white/60">{match.tagline}</div>
                  </div>

                  <div className="relative mt-4 flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold tracking-tight sm:text-5xl">{inr(match.priceInr)}</span>
                    <span className="text-sm text-white/50">/mo</span>
                  </div>

                  <div className="relative mt-4 grid grid-cols-2 gap-2 text-[11px]">
                    {match.category === "vps" ? (
                      <>
                        <ResultChip label="CPU" value={`${match.specs.vcpu} vCPU`} />
                        <ResultChip label="RAM" value={`${match.specs.ramGb} GB`} />
                        <ResultChip label="NVMe" value={`${match.specs.storageGb} GB`} />
                        <ResultChip label="BW" value={`${match.specs.bandwidthTb} TB`} />
                      </>
                    ) : (
                      <>
                        <ResultChip label="Sites" value={String(match.specs.websites)} />
                        <ResultChip label="Storage" value={`${match.specs.storageGb} GB`} />
                        <ResultChip label="BW" value={String(match.specs.bandwidth)} />
                        <ResultChip label="Panel" value={String(match.specs.panel)} />
                      </>
                    )}
                  </div>

                  <div className="relative mt-5 flex flex-col gap-2 sm:flex-row">
                    <Link
                      to="/checkout/$planId"
                      params={{ planId: match.id }}
                      className="group inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-brand-dark transition-all hover:bg-brand-accent"
                    >
                      Deploy now
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                    <Link
                      to="/plan-finder"
                      className="inline-flex items-center justify-center rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-white/80 transition-all hover:border-white/40 hover:text-white"
                    >
                      Compare
                    </Link>
                  </div>
                </>
              ) : (
                <div className="mt-6 text-sm text-white/70">
                  No plan matches — try a higher budget or a different category.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ResultChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1.5">
      <div className="text-[9px] font-bold uppercase tracking-wider text-white/40">{label}</div>
      <div className="mt-0.5 font-mono text-[12px] font-bold text-white">{value}</div>
    </div>
  );
}
