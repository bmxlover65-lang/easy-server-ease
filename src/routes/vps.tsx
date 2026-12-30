import { createFileRoute, Link } from "@tanstack/react-router";
import { Cpu, HardDrive, MemoryStick, Wifi, Server, Check } from "lucide-react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { AVAILABLE_PLANS, inr, isWindowsVps, isSsdVps, isNvmeVps, type Plan } from "@/lib/plans";
import { seoHead, breadcrumbLd, productListLd, serviceLd } from "@/lib/seo";

export const Route = createFileRoute("/vps")({
  head: () =>
    seoHead({
      path: "/vps",
      title: "NVMe VPS, SSD VPS & Windows RDP Hosting | HyperHost",
      description:
        "Three VPS lines: NVMe VPS from ₹950/mo, SSD VPS from ₹849/mo and Windows VPS / RDP from ₹849/mo with Windows licensing included.",
      keywords:
        "vps hosting india, cheap vps india, nvme vps, kvm vps hosting, linux vps india, ryzen vps, unmanaged vps, hyperhost vps, buy vps upi",
      jsonLd: [
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "VPS Hosting", path: "/vps" },
        ]),
        serviceLd({
          name: "HyperHost KVM VPS Hosting",
          description: "NVMe KVM VPS servers with full root access in India, Germany and USA.",
          path: "/vps",
          price: 950,
        }),
        productListLd(
          "HyperHost VPS Plans",
          "/vps",
          AVAILABLE_PLANS.filter((p) => p.category === "vps")
            .slice(0, 20)
            .map((p) => ({
              name: `HyperHost ${p.name}`,
              description: p.tagline ?? `${p.name} KVM VPS with NVMe storage and full root access`,
              price: p.priceInr,
            })),
        ),
      ],
    }),
  component: VpsPage,
});

function VpsPage() {
  const nvmeLine = AVAILABLE_PLANS.filter(isNvmeVps);
  const ssdLine = AVAILABLE_PLANS.filter(isSsdVps);
  const windowsLine = AVAILABLE_PLANS.filter(isWindowsVps);

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />

      <section className="w-full px-6 py-14 lg:px-10 xl:px-12">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand">
            <Server className="size-3.5" /> Cloud VPS
          </span>
          <h1 className="mt-4 text-4xl font-extrabold text-brand-dark md:text-5xl">NVMe, SSD & Windows VPS Hosting</h1>
          <p className="mt-3 text-ink-soft">
            High-performance VPS hosting with full root access, NVMe SSD storage, dedicated resources, DDoS
            protection and 24/7 uptime. Perfect for developers, businesses, game servers, websites, bots, VPNs
            and custom applications.
          </p>
          <nav aria-label="VPS types" className="mt-5 flex flex-wrap justify-center gap-2">
            <a href="#nvme-plans" className="max-md:inline-flex max-md:min-h-10 max-md:items-center rounded-full border border-hairline bg-white px-4 py-1.5 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand">NVMe VPS</a>
            <a href="#ssd-plans" className="max-md:inline-flex max-md:min-h-10 max-md:items-center rounded-full border border-hairline bg-white px-4 py-1.5 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand">SSD VPS</a>
            <a href="#windows-plans" className="max-md:inline-flex max-md:min-h-10 max-md:items-center rounded-full border border-hairline bg-white px-4 py-1.5 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand">Windows VPS / RDP</a>
          </nav>
        </div>

        {/* NVMe Cloud VPS line-up */}

        {nvmeLine.length > 0 && (
          <div className="mx-auto mt-16 max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="nvme-plans" className="scroll-mt-24 text-2xl font-extrabold text-brand-dark">NVMe VPS</h2>
                <p className="mt-1 text-sm text-ink-mute">
                  Six NVMe configurations with 4–48 GB RAM, 40–200 GB storage and 32 TB monthly bandwidth.
                </p>
              </div>
              <span className="rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
                32 TB Monthly Bandwidth
              </span>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {nvmeLine.map((p) => <VpsCard key={p.id} plan={p} compact />)}
            </div>
          </div>
        )}

        <section aria-labelledby="ssd-plans" className="mx-auto mt-16 max-w-6xl">
          <h2 id="ssd-plans" className="scroll-mt-24 text-2xl font-extrabold text-brand-dark">SSD VPS</h2>
          <p className="mt-2 text-sm text-ink-soft">Four budget Linux VPS configurations on SSD storage with full root / SSH access.</p>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {ssdLine.map((p) => <VpsCard key={p.id} plan={p} compact />)}
          </div>
        </section>

        <section aria-labelledby="windows-plans" className="mx-auto mt-16 max-w-6xl">
          <h2 id="windows-plans" className="scroll-mt-24 text-2xl font-extrabold text-brand-dark">Windows VPS / RDP</h2>
          <p className="mt-2 text-sm text-ink-soft">Three configurations with Windows licensing included. Administrator and RDP access are delivered after payment verification and server setup.</p>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {windowsLine.map((p) => <VpsCard key={p.id} plan={p} />)}
          </div>
        </section>
      </section>
      <SiteFooter />
    </div>
  );
}

function VpsCard({ plan: p, compact }: { plan: Plan; compact?: boolean }) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl border bg-white p-6 transition-all ${
        p.popular ? "border-brand shadow-brand ring-1 ring-brand/20" : "border-hairline hover:border-brand/40 hover:shadow-lg"
      }`}
    >
      {p.popular && (
        <span className="absolute -top-3 right-5 rounded-full bg-brand px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
          Best Value
        </span>
      )}
      <h3 className="font-mono text-base font-bold tracking-tight text-brand-dark">{p.name}</h3>
      <p className="mt-0.5 text-xs text-ink-mute">{p.tagline}</p>

      <dl className="mt-5 divide-y divide-hairline rounded-xl border border-hairline bg-surface-muted">
        <Row label={(p.specs.vcpu ?? 0) >= 4 && p.cpu?.includes("EPYC") ? "Cores" : "vCores"} value={`${p.specs.vcpu} ${p.cpu?.includes("EPYC") ? "Cores" : "vCore"}`} icon={Cpu} />
        <Row label={`${p.specs.ramType ?? "DDR4"} RAM`} value={`${p.specs.ramGb} GB`} icon={MemoryStick} />
        <Row label={isWindowsVps(p) || isSsdVps(p) ? "SSD Storage" : "NVMe SSD"} value={`${p.specs.storageGb} GB`} icon={HardDrive} />
        <Row label="Network" value={p.specs.network ?? "Provider allocation"} icon={Wifi} />
        <Row label="Bandwidth" value={p.specs.bandwidthTb ? `${p.specs.bandwidthTb} TB / mo` : (p.specs.bandwidth ?? "Unlimited")} icon={Wifi} />
      </dl>

      <div className="mt-5 flex items-baseline gap-1">
        <span className="text-3xl font-extrabold text-brand-dark">{inr(p.priceInr)}.00</span>
        <span className="text-sm text-ink-mute">/mo</span>
      </div>
      <div className="mt-1 text-[11px] text-ink-mute">
        {p.specs.location ?? (isWindowsVps(p) ? "Location confirmed during setup" : "IN / SG / DE")}{p.cpu ? ` · ${p.cpu}` : ""}
      </div>

      {!compact && (
        <ul className="mt-4 flex-1 space-y-1.5 text-sm text-ink-soft">
          {p.features.slice(4).map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-brand" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      )}

      <Link
        to="/checkout/$planId"
        params={{ planId: p.id }}
        className="mt-6 block rounded-xl bg-brand-dark px-4 py-3 text-center text-sm font-bold text-white transition-all hover:bg-brand"
      >
        Order Now
      </Link>
    </div>
  );
}

function Row({ label, value, icon: Icon }: { label: string; value: string; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5 text-sm">
      <span className="flex items-center gap-2 text-ink-mute"><Icon className="size-4 text-brand" />{label}</span>
      <span className="font-mono font-bold text-brand-dark">{value}</span>
    </div>
  );
}

