import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Cpu, HardDrive, MemoryStick, Wifi, MapPin, Server, Check } from "lucide-react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { PLANS, inr, REGIONS, CPU_TYPES, type PlanRegion, type Plan } from "@/lib/plans";
import { seoHead, breadcrumbLd, productListLd, serviceLd } from "@/lib/seo";

export const Route = createFileRoute("/vps")({
  head: () =>
    seoHead({
      path: "/vps",
      title: "VPS Hosting India — Cheap NVMe KVM VPS from ₹699 | HyperHost",
      description:
        "Buy a Linux KVM VPS from HyperHost: NVMe Gen4 storage, full root SSH, Ryzen 9 / EPYC / Ampere nodes in India, Germany and USA, DDoS protection and 60-second setup from ₹699/mo.",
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
          price: 699,
        }),
        productListLd(
          "HyperHost VPS Plans",
          "/vps",
          PLANS.filter((p) => p.category === "vps")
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
  const [region, setRegion] = useState<PlanRegion>("IN");
  const [cpu, setCpu] = useState<string>(CPU_TYPES.IN[0]);

  const cpus = CPU_TYPES[region];
  const activeCpu = cpus.includes(cpu) ? cpu : cpus[0];

  const plans = useMemo(
    () => PLANS.filter((p) => p.category === "vps" && p.region === region && p.cpu === activeCpu),
    [region, activeCpu],
  );
  const nvmeLine = PLANS.filter((p) => p.id.startsWith("nvme-vps-"));
  const amdLine = PLANS.filter((p) => p.id.startsWith("amd-"));
  const classic = PLANS.filter((p) => p.category === "vps" && !p.region && !p.id.startsWith("nvme-vps-") && !p.id.startsWith("amd-"));



  return (
    <div className="min-h-screen bg-background">
      <SiteNav />

      <section className="w-full px-6 py-14 lg:px-10 xl:px-12">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand">
            <Server className="size-3.5" /> Cloud VPS
          </span>
          <h1 className="mt-4 text-4xl font-extrabold text-brand-dark md:text-5xl">VPS Hosting Solutions</h1>
          <p className="mt-3 text-ink-soft">
            High-performance VPS hosting with full root access, NVMe SSD storage, dedicated resources, DDoS
            protection and 24/7 uptime. Perfect for developers, businesses, game servers, websites, bots, VPNs
            and custom applications.
          </p>
          <div className="mt-4 inline-flex rounded-full border border-hairline bg-white px-3 py-1 text-xs font-bold text-ink-soft">
            ₹ INR
          </div>
        </div>

        {/* Configurator */}
        <div className="mx-auto mt-10 max-w-5xl rounded-2xl border border-hairline bg-white p-6 shadow-sm">
          <Step n={1} label="Location" icon={MapPin}>
            {REGIONS.map((r) => (
              <Chip key={r.id} active={region === r.id} onClick={() => { setRegion(r.id); setCpu(CPU_TYPES[r.id][0]); }}>
                <span className="mr-1">{r.flag}</span> {r.label}
              </Chip>
            ))}
          </Step>

          <div className="my-5 h-px bg-hairline" />

          <Step n={2} label="CPU Type" icon={Cpu}>
            {cpus.map((c) => (
              <Chip key={c} active={activeCpu === c} onClick={() => setCpu(c)}>{c}</Chip>
            ))}
          </Step>
        </div>

        {/* Plans */}
        <div className="mx-auto mt-8 max-w-6xl">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-ink-mute">
            <span className="grid size-6 place-items-center rounded-full bg-brand text-[11px] font-extrabold text-white">3</span>
            Choose Plan
          </h2>

          <div className="mt-5 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((p) => <VpsCard key={p.id} plan={p} />)}
          </div>
        </div>

        {/* AMD Ryzen line-up */}
        {amdLine.length > 0 && (
          <div className="mx-auto mt-16 max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold text-brand-dark">AMD Ryzen VPS</h2>
                <p className="mt-1 text-sm text-ink-mute">
                  High-clock 3.1 GHz AMD cores with NVMe storage, 1 Gbps network and instant provisioning.
                </p>
              </div>
              <span className="rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
                3.1 GHz · 1 Gbps
              </span>
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {amdLine.map((p) => <VpsCard key={p.id} plan={p} />)}
            </div>
          </div>
        )}

        {/* NVMe Cloud VPS line-up */}

        {nvmeLine.length > 0 && (
          <div className="mx-auto mt-16 max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold text-brand-dark">NVMe Cloud VPS</h2>
                <p className="mt-1 text-sm text-ink-mute">
                  Unlimited-bandwidth KVM instances from 4 GB to 96 GB RAM — scale up any time.
                </p>
              </div>
              <span className="rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
                Unlimited Bandwidth
              </span>
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {nvmeLine.map((p) => <VpsCard key={p.id} plan={p} compact />)}
            </div>
          </div>
        )}

        {/* Classic line-up */}
        {classic.length > 0 && (

          <div className="mx-auto mt-16 max-w-6xl">
            <h2 className="text-2xl font-extrabold text-brand-dark">HyperHost Classic VPS</h2>
            <p className="mt-1 text-sm text-ink-mute">Our original multi-region NVMe KVM line-up — still available.</p>
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {classic.map((p) => <VpsCard key={p.id} plan={p} compact />)}
            </div>
          </div>
        )}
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
        <Row label="NVMe SSD" value={`${p.specs.storageGb} GB`} icon={HardDrive} />
        <Row label="Bandwidth" value={p.specs.bandwidthTb ? `${p.specs.bandwidthTb} TB / mo` : (p.specs.bandwidth ?? "Unlimited")} icon={Wifi} />
      </dl>

      <div className="mt-5 flex items-baseline gap-1">
        <span className="text-3xl font-extrabold text-brand-dark">{inr(p.priceInr)}.00</span>
        <span className="text-sm text-ink-mute">/mo</span>
      </div>
      <div className="mt-1 text-[11px] text-ink-mute">
        {p.specs.location ?? "IN / SG / DE"}{p.cpu ? ` · ${p.cpu}` : ""}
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

function Step({ n, label, icon: Icon, children }: { n: number; label: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-ink-mute">
        <span className="grid size-6 place-items-center rounded-full bg-brand text-[11px] font-extrabold text-white">{n}</span>
        <Icon className="size-4 text-brand" /> {label}
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition-all ${
        active ? "border-brand bg-brand text-white shadow-brand" : "border-hairline bg-white text-ink-soft hover:border-brand hover:text-brand"
      }`}
    >
      {children}
    </button>
  );
}
