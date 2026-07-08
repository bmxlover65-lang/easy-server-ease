import { createFileRoute, Link } from "@tanstack/react-router";
import { Cpu, HardDrive, MemoryStick, Wifi } from "lucide-react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { PLANS, inr } from "@/lib/plans";

export const Route = createFileRoute("/vps")({
  head: () => ({
    meta: [
      { title: "NVMe Cloud VPS — HyperHost KVM VPS Hosting" },
      { name: "description", content: "Full root SSH KVM VPS with NVMe SSD from ₹499/mo. Up to 12 vCPU, 64 GB RAM, 1 TB NVMe. India / Singapore / Germany locations." },
      { property: "og:title", content: "NVMe Cloud VPS — HyperHost" },
      { property: "og:description", content: "KVM NVMe VPS from ₹499/mo. Full root, 60-second deploy." },
    ],
  }),
  component: VpsPage,
});

function VpsPage() {
  const vps = PLANS.filter((p) => p.category === "vps");
  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold text-brand-dark md:text-5xl">NVMe Cloud VPS</h1>
          <p className="mx-auto mt-3 max-w-2xl text-ink-soft">
            KVM virtualization, full root SSH, DDoS-protected 1 Gbps port. Deploy in 60 seconds.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {vps.map((p) => (
            <div key={p.id} className={`relative rounded-2xl border p-6 ${p.popular ? "border-brand shadow-brand" : "border-hairline"} bg-white`}>
              {p.popular && (
                <span className="absolute -top-3 right-6 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">Best Value</span>
              )}
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-xl font-bold text-brand-dark">{p.name}</h3>
                  <p className="text-sm text-ink-mute">{p.tagline}</p>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-extrabold text-brand-dark">{inr(p.priceInr)}</div>
                  <div className="text-xs text-ink-mute">/month</div>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-surface-muted p-4 font-mono text-sm">
                <Spec icon={Cpu} label={`${p.specs.vcpu} vCPU`} />
                <Spec icon={MemoryStick} label={`${p.specs.ramGb} GB RAM`} />
                <Spec icon={HardDrive} label={`${p.specs.storageGb} GB NVMe`} />
                <Spec icon={Wifi} label={`${p.specs.bandwidthTb} TB / mo`} />
              </div>
              <div className="mt-3 text-xs text-ink-mute">Location: {p.specs.location}</div>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-ink-soft">
                {p.features.map((f) => <li key={f}>• {f}</li>)}
              </ul>
              <Link
                to="/checkout/$planId"
                params={{ planId: p.id }}
                className="mt-6 block rounded-xl bg-brand-dark px-4 py-3 text-center text-sm font-bold text-white transition-all hover:bg-brand"
              >
                Deploy {p.name}
              </Link>
            </div>
          ))}
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function Spec({ icon: Icon, label }: { icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <div className="flex items-center gap-2 text-ink">
      <Icon className="size-4 text-brand" />
      <span>{label}</span>
    </div>
  );
}
