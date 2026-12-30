import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { AVAILABLE_PLANS, inr } from "@/lib/plans";
import { seoHead, breadcrumbLd } from "@/lib/seo";

export const Route = createFileRoute("/plan-finder")({
  head: () =>
    seoHead({
      path: "/plan-finder",
      title: "Hosting & VPS Plan Finder — Match Your Budget | HyperHost",
      description:
        "Enter your budget, vCPU, RAM and storage needs and HyperHost instantly recommends the cheapest matching VPS or web hosting plan, with live Indian Rupee pricing.",
      keywords: "hosting plan finder, vps configurator, compare vps plans india, best vps for my budget",
      jsonLd: [
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Plan Finder", path: "/plan-finder" },
        ]),
      ],
    }),
  component: PlanFinder,
});

function PlanFinder() {
  const [budget, setBudget] = useState(1000);
  const [vcpu, setVcpu] = useState(2);
  const [ram, setRam] = useState(4);
  const [storage, setStorage] = useState(50);
  const [type, setType] = useState<"any" | "shared" | "cloud" | "vps">("any");

  const matches = useMemo(() => {
    return AVAILABLE_PLANS
      .filter((p) => (type === "any" ? true : p.category === type))
      .filter((p) => p.priceInr <= budget)
      .map((p) => {
        let score = 0;
        // Prefer plans that meet or exceed needs, but not by too much
        const cpu = p.specs.vcpu ?? 0;
        const r = p.specs.ramGb ?? 0;
        const s = p.specs.storageGb ?? 0;
        if (p.category === "vps") {
          if (cpu >= vcpu) score += 30 - Math.min(15, (cpu - vcpu) * 3);
          if (r >= ram) score += 30 - Math.min(15, (r - ram) * 2);
          if (s >= storage) score += 20 - Math.min(10, (s - storage) * 0.05);
        } else {
          if (s >= storage) score += 25;
          score += 15; // baseline hosting relevance
        }
        // Prefer using more of budget (better value up to 90%)
        const use = p.priceInr / budget;
        score += Math.min(15, use * 15);
        if (p.popular) score += 5;
        return { plan: p, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [budget, vcpu, ram, storage, type]);

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-6xl px-6 py-14 lg:px-8">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold text-brand-dark md:text-5xl">Find your perfect plan</h1>
          <p className="mx-auto mt-3 max-w-2xl text-ink-soft">
            Move the sliders. We'll instantly recommend the best-fit hosting or VPS plan.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="rounded-2xl border border-hairline bg-white p-6">
            <h2 className="text-lg font-bold text-brand-dark">Your needs</h2>

            <Slider label="Monthly budget" value={budget} min={49} max={2500} step={50} suffix={inr(budget)} onChange={setBudget} />
            <Slider label="vCPU cores" value={vcpu} min={1} max={12} step={1} suffix={`${vcpu} vCPU`} onChange={setVcpu} />
            <Slider label="RAM" value={ram} min={2} max={64} step={2} suffix={`${ram} GB`} onChange={setRam} />
            <Slider label="Storage" value={storage} min={10} max={1000} step={10} suffix={`${storage} GB`} onChange={setStorage} />

            <div className="mt-4">
              <label className="mb-2 block text-sm font-semibold text-ink">Product type</label>
              <div className="flex flex-wrap gap-2">
                {(["any", "shared", "cloud", "vps"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setType(t)}
                    className={`max-md:min-h-10 max-md:px-3.5 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide ${
                      type === t ? "bg-brand text-white" : "bg-surface-muted text-ink-soft hover:bg-hairline"
                    }`}
                  >
                    {t === "any" ? "Any" : t === "shared" ? "Shared" : t === "cloud" ? "Cloud" : "VPS"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-bold text-brand-dark">Top matches</h2>
            {matches.length === 0 && (
              <div className="rounded-2xl border border-hairline bg-white p-6 text-sm text-ink-mute">
                No plans under {inr(budget)} match. Increase your budget or change product type.
              </div>
            )}
            {matches.map(({ plan }, i) => (
              <div key={plan.id} className={`rounded-2xl border p-5 ${i === 0 ? "border-brand shadow-brand bg-white" : "border-hairline bg-white"}`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    {i === 0 && <div className="mb-1 text-xs font-bold uppercase tracking-wide text-brand">Best match</div>}
                    <h3 className="text-lg font-bold text-brand-dark">{plan.name}</h3>
                    <p className="text-sm text-ink-mute">{plan.tagline}</p>
                    <div className="mt-2 text-xs text-ink-soft">
                      {plan.category === "vps"
                        ? `${plan.specs.vcpu} vCPU · ${plan.specs.ramGb} GB RAM · ${plan.specs.storageGb} GB NVMe · ${plan.specs.bandwidthTb} TB BW`
                        : `${plan.specs.websites} site(s) · ${plan.specs.storageGb} GB · ${plan.specs.bandwidth} BW · ${plan.specs.panel}`}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-extrabold text-brand-dark">{inr(plan.priceInr)}</div>
                    <div className="text-xs text-ink-mute">/mo</div>
                  </div>
                </div>
                <Link
                  to="/checkout/$planId"
                  params={{ planId: plan.id }}
                  className="mt-4 inline-block rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand"
                >
                  Order this plan
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function Slider({
  label, value, min, max, step, suffix, onChange,
}: { label: string; value: number; min: number; max: number; step: number; suffix: string; onChange: (n: number) => void }) {
  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center justify-between">
        <label className="text-sm font-semibold text-ink">{label}</label>
        <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono text-sm text-brand-dark">{suffix}</span>
      </div>
      <input
        type="range"
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-brand"
      />
    </div>
  );
}
