import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Check, Copy, ChevronDown, Cpu, HardDrive, Wifi, Shield, Zap, Terminal,
  Headphones, ArrowRight, Server, Globe2, Clock, Award, Lock, Activity,
} from "lucide-react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { PLANS, inr, type Plan } from "@/lib/plans";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HyperHost — NVMe Cloud, cPanel & VPS Hosting in India" },
      { name: "description", content: "Deploy in 60 seconds. LiteSpeed + NVMe Gen4 shared, cloud and VPS hosting from ₹49/mo. Mumbai datacenter, UPI billing, cPanel & full root access." },
      { property: "og:title", content: "HyperHost — Premium NVMe & VPS Hosting" },
      { property: "og:description", content: "cPanel, Cloud NVMe and Root VPS hosting engineered for Indian developers. From ₹49/mo, UPI accepted." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteNav />
      <Hero />
      <TrustMarquee />
      <TechStrip />
      <PricingSection />
      <VpsSection />
      <ComparisonTable />
      <FeatureGrid />
      <Testimonials />
      <Datacenters />
      <Faq />
      <CtaBand />
      <SiteFooter />
    </div>
  );
}

/* ------------------------------ TRUST MARQUEE ------------------------------ */

function TrustMarquee() {
  const items = ["cPanel", "LiteSpeed", "CloudLinux", "Imunify360", "JetBackup", "Cloudflare", "WordPress", "Softaculous", "KVM", "AlmaLinux"];
  return (
    <div className="border-y border-hairline bg-white overflow-hidden">
      <div className="mx-auto max-w-7xl px-6 py-6 lg:px-8 flex items-center gap-8">
        <div className="shrink-0 text-[10px] font-bold uppercase tracking-[0.2em] text-ink-mute">Powered by</div>
        <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
          <div className="flex gap-12 animate-[marquee_35s_linear_infinite] whitespace-nowrap">
            {[...items, ...items].map((n, i) => (
              <span key={i} className="text-lg font-black tracking-tight text-brand-dark/40 hover:text-brand-dark transition-colors">{n}</span>
            ))}
          </div>
        </div>
      </div>
      <style>{`@keyframes marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}`}</style>
    </div>
  );
}

/* ------------------------------ COMPARISON --------------------------------- */

function ComparisonTable() {
  const rows = [
    { f: "NVMe Gen4 storage", hh: true, others: "SATA SSD" },
    { f: "LiteSpeed Enterprise", hh: true, others: "Apache / Nginx" },
    { f: "Mumbai datacenter", hh: true, others: "US / EU only" },
    { f: "UPI + Autopay", hh: true, others: "Cards only" },
    { f: "60-second provisioning", hh: true, others: "2–24 hours" },
    { f: "WhatsApp support 24×7", hh: true, others: "Email only" },
    { f: "Free daily backups", hh: true, others: "Paid add-on" },
  ];
  return (
    <section className="bg-white py-24">
      <div className="mx-auto max-w-5xl px-6 lg:px-8">
        <SectionHeader eyebrow="Comparison" title="Why teams switch to HyperHost" sub="A quick side-by-side against typical Indian hosting providers." />
        <div className="mt-12 overflow-hidden rounded-2xl border border-hairline">
          <div className="grid grid-cols-[1.5fr_1fr_1fr] bg-surface-muted">
            <div className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-ink-mute">Feature</div>
            <div className="px-6 py-4 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-brand">HyperHost</div>
            </div>
            <div className="px-6 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-ink-mute">Typical host</div>
          </div>
          {rows.map((r, i) => (
            <div key={r.f} className={`grid grid-cols-[1.5fr_1fr_1fr] items-center ${i % 2 ? "bg-surface/50" : "bg-white"}`}>
              <div className="px-6 py-4 text-sm font-semibold text-brand-dark">{r.f}</div>
              <div className="px-6 py-4 text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
                  <Check className="size-3" strokeWidth={3} /> Included
                </span>
              </div>
              <div className="px-6 py-4 text-center text-xs text-ink-mute">{r.others}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ TESTIMONIALS ------------------------------- */

function Testimonials() {
  const quotes = [
    { q: "Migrated from Hostinger — LiteSpeed + NVMe cut our TTFB by 4×. Support responds on WhatsApp in minutes.", n: "Rohan Mehta", r: "Founder, ShopKart" },
    { q: "The VPS deploys in literally 40 seconds. IP, panel, root password — all in the dashboard. Feels like DigitalOcean but INR-billed.", n: "Priya Sharma", r: "Full-stack dev, Bengaluru" },
    { q: "Ran a Diwali flash sale on Storm Cloud — 12k concurrent users, zero downtime. This is what Indian hosting should look like.", n: "Arjun Kapoor", r: "CTO, LocalCart" },
  ];
  return (
    <section className="bg-surface py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader eyebrow="Customers" title="Built for developers &amp; teams" sub="2,400+ Indian creators run production workloads on HyperHost." />
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {quotes.map((t) => (
            <figure key={t.n} className="flex flex-col rounded-2xl border border-hairline bg-white p-8 transition-all hover:-translate-y-1 hover:shadow-xl">
              <svg className="size-8 text-brand/30" viewBox="0 0 32 32" fill="currentColor"><path d="M10 8c-3.3 0-6 2.7-6 6v10h10V14H8c0-1.1.9-2 2-2V8zm14 0c-3.3 0-6 2.7-6 6v10h10V14h-6c0-1.1.9-2 2-2V8z"/></svg>
              <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-ink-soft">"{t.q}"</blockquote>
              <figcaption className="mt-6 border-t border-hairline pt-4">
                <div className="text-sm font-bold text-brand-dark">{t.n}</div>
                <div className="text-xs text-ink-mute">{t.r}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------- HERO ---------------------------------- */

function Hero() {
  return (
    <header className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-40 top-20 h-[520px] w-[520px] rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute right-[-10%] top-40 h-[520px] w-[520px] rounded-full bg-brand-accent/10 blur-3xl" />
        <svg className="absolute inset-0 h-full w-full opacity-[0.04]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      <div className="mx-auto max-w-7xl px-6 pt-14 pb-24 lg:px-8 lg:pt-20 lg:pb-28">
        {/* Editorial top rail */}
        <div className="mb-10 flex items-center justify-between border-b border-hairline pb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-mute">
          <span>Doc / Home_01</span>
          <span className="hidden sm:inline">Est. 2024 · Mumbai, IN</span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-emerald-500" /> All systems operational
          </span>
        </div>

        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-brand" />
              </span>
              India's fastest NVMe infrastructure
            </div>
            <h1 className="text-[44px] font-extrabold leading-[0.98] tracking-[-0.03em] text-brand-dark sm:text-6xl lg:text-[76px]">
              Deploy in <span className="italic font-black">seconds.</span>
              <br />
              Scale with <span className="relative inline-block text-brand">
                confidence
                <svg className="absolute -bottom-2 left-0 h-3 w-full" viewBox="0 0 200 12" preserveAspectRatio="none">
                  <path d="M2 8 Q 50 2, 100 6 T 198 6" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
                </svg>
              </span>
              <span className="text-brand">.</span>
            </h1>
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-ink-soft">
              LiteSpeed-powered shared &amp; cloud hosting plus NVMe Gen4 root VPS —
              engineered for Indian developers. Instant provisioning, UPI billing,
              cPanel &amp; full SSH. <span className="font-mono text-sm text-brand-dark">From ₹49/mo.</span>
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to="/plan-finder"
                className="group inline-flex items-center gap-2 rounded-xl bg-brand-dark px-7 py-4 font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand"
              >
                Find my plan
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/vps"
                className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-white px-7 py-4 font-bold text-brand-dark transition-all hover:border-brand/40 hover:bg-surface-muted"
              >
                Compare VPS specs
              </Link>
              <a href="#faq" className="ml-1 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-brand">
                or read the FAQ <ArrowRight className="size-3.5" />
              </a>
            </div>

            <div className="mt-12 grid max-w-lg grid-cols-3 gap-4">
              {[
                { k: "99.99%", v: "Uptime SLA" },
                { k: "< 60s", v: "Provisioning" },
                { k: "24×7", v: "Human support" },
              ].map((s) => (
                <div key={s.v} className="border-l-2 border-brand/40 pl-3">
                  <div className="text-xl font-extrabold tracking-tight text-brand-dark">{s.k}</div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-mute">{s.v}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <ServerConsole />
            {/* Floating stat chips */}
            <div className="hidden lg:block absolute -left-6 top-16 rounded-xl border border-hairline bg-white p-3 shadow-xl">
              <div className="text-[9px] font-bold uppercase tracking-widest text-ink-mute">Latency</div>
              <div className="mt-0.5 font-mono text-sm font-black text-brand-dark">12 ms</div>
              <div className="mt-1 flex items-end gap-0.5 h-4">
                {[3,5,4,6,5,7,6,8,7,9].map((h,i)=>(<div key={i} className="w-1 rounded-sm bg-brand" style={{height:`${h*2}px`}}/>))}
              </div>
            </div>
            <div className="hidden lg:flex absolute -right-4 bottom-10 items-center gap-2 rounded-full border border-hairline bg-white px-4 py-2 shadow-xl">
              <span className="grid size-6 place-items-center rounded-full bg-emerald-500 text-white text-xs font-bold">✓</span>
              <div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-ink-mute">Payment</div>
                <div className="text-xs font-black text-brand-dark">UPI verified</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

function ServerConsole() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1400);
    return () => clearInterval(id);
  }, []);
  const cpu = 12 + (tick % 5) * 2;
  const io = 62 + (tick % 3) * 6;

  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-tr from-brand/25 via-brand-accent/10 to-transparent blur-3xl" />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-brand-dark shadow-2xl">
        {/* Title bar */}
        <div className="flex items-center gap-2 border-b border-white/10 bg-white/5 px-4 py-2.5">
          <div className="size-2.5 rounded-full bg-red-500/70" />
          <div className="size-2.5 rounded-full bg-amber-500/70" />
          <div className="size-2.5 rounded-full bg-emerald-500/70" />
          <div className="ml-3 font-mono text-[11px] tracking-wide text-white/40">
            root@hyperhost-bom-01:~
          </div>
          <div className="ml-auto flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
            <span className="size-1.5 rounded-full bg-emerald-400" /> Online
          </div>
        </div>

        <div className="space-y-4 p-5 font-mono text-[13px] leading-relaxed">
          <div>
            <span className="text-brand-accent">$</span>{" "}
            <span className="text-white/80">hyperhost provision --plan vps-6c --region bom</span>
          </div>
          <div className="text-emerald-400">✓ instance ready · 6 vCPU · 32 GB DDR4 · 500 GB NVMe</div>

          <div className="grid grid-cols-2 gap-3">
            <MetricTile label="CPU load" value={`${cpu}.${(tick * 3) % 10}%`} pct={cpu * 3} tone="brand" />
            <MetricTile label="NVMe I/O" value={`${io} MB/s`} pct={io} tone="accent" />
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <FieldRow label="IP" value="203.0.113.42" copyable />
            <FieldRow label="USER" value="root" />
            <FieldRow label="PASS" value="•••••••••••••" />
            <FieldRow label="NS1" value="ns1.hyperhost.tech" />
            <FieldRow label="NS2" value="ns2.hyperhost.tech" last />
          </div>

          <div className="flex items-center gap-2 text-white/60">
            <span className="text-brand-accent">$</span>
            <span className="inline-block h-4 w-2 animate-pulse bg-brand-accent/80" />
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricTile({ label, value, pct, tone }: { label: string; value: string; pct: number; tone: "brand" | "accent" }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
      <div className="flex items-baseline justify-between">
        <div className="text-[10px] font-bold uppercase tracking-wider text-white/40">{label}</div>
        <div className={`text-sm font-bold ${tone === "brand" ? "text-brand-accent" : "text-emerald-300"}`}>{value}</div>
      </div>
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full transition-all duration-700 ${tone === "brand" ? "bg-brand" : "bg-brand-accent"}`}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
    </div>
  );
}

function FieldRow({ label, value, copyable, last }: { label: string; value: string; copyable?: boolean; last?: boolean }) {
  return (
    <div className={`flex items-center justify-between py-1.5 ${last ? "" : "border-b border-white/5"}`}>
      <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">{label}</span>
      <span className="flex items-center gap-2 text-white/85">
        {value}
        {copyable && <Copy className="size-3 text-white/30" />}
      </span>
    </div>
  );
}

/* ------------------------------- TECH STRIP ------------------------------- */

function TechStrip() {
  const items = [
    { k: "Technology", v: "LiteSpeed Enterprise" },
    { k: "Storage", v: "PCIe Gen4 NVMe" },
    { k: "Payments", v: "UPI · Cards · Netbanking" },
    { k: "Control", v: "cPanel · SSH · KVM" },
  ];
  return (
    <div className="border-y border-hairline bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-6 py-8 md:grid-cols-4 lg:px-8">
        {items.map((i) => (
          <div key={i.k} className="flex flex-col gap-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-mute">{i.k}</div>
            <div className="text-sm font-bold text-brand-dark">{i.v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------- PRICING ---------------------------------- */

function PricingSection() {
  const [tab, setTab] = useState<"shared" | "cloud">("cloud");
  const list = PLANS.filter((p) => p.category === tab);
  return (
    <section id="hosting" className="bg-surface py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader
          eyebrow="Web Hosting"
          title="Pricing for every scale"
          sub="Billed in INR. Transparent pricing. No hidden costs. Cancel anytime."
        />

        <div className="mt-10 flex justify-center">
          <div className="inline-flex rounded-full border border-hairline bg-white p-1">
            {(["shared", "cloud"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full px-5 py-2 text-xs font-bold uppercase tracking-wider transition-all ${
                  tab === t ? "bg-brand-dark text-white shadow-brand" : "text-ink-soft hover:text-brand-dark"
                }`}
              >
                {t === "shared" ? "cPanel Shared" : "NVMe Cloud"}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {list.map((p) => <PlanCard key={p.id} plan={p} />)}
        </div>
      </div>
    </section>
  );
}

function PlanCard({ plan }: { plan: Plan }) {
  const featured = plan.popular;
  return (
    <div
      className={`group relative flex flex-col rounded-2xl border p-6 transition-all ${
        featured
          ? "border-brand bg-white shadow-brand"
          : "border-hairline bg-white hover:-translate-y-1 hover:border-brand/40 hover:shadow-xl"
      }`}
    >
      {featured && (
        <div className="absolute -top-3 left-6 rounded-full bg-brand px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
          Most popular
        </div>
      )}
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand">{plan.category === "shared" ? "cPanel" : "Cloud NVMe"}</div>
      <h3 className="mt-2 text-xl font-extrabold text-brand-dark">{plan.name}</h3>
      <p className="mt-1 text-xs text-ink-mute">{plan.tagline}</p>

      <div className="mt-5 flex items-baseline gap-1">
        <span className="text-4xl font-extrabold tracking-tight text-brand-dark">{inr(plan.priceInr)}</span>
        <span className="text-sm text-ink-mute">/mo</span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 rounded-lg border border-hairline bg-surface-muted p-3 text-[11px]">
        <SpecCell label="Sites" value={String(plan.specs.websites ?? "—")} />
        <SpecCell label="Storage" value={`${plan.specs.storageGb ?? "—"} GB`} />
        <SpecCell label="Bandwidth" value={String(plan.specs.bandwidth ?? "—")} />
        <SpecCell label="Panel" value={plan.specs.panel ?? "cPanel"} />
      </div>

      <ul className="mt-5 flex-1 space-y-2">
        {plan.features.slice(0, 5).map((f) => (
          <li key={f} className="flex items-center gap-2 text-xs text-ink-soft">
            <Check className="size-3.5 shrink-0 text-brand" strokeWidth={3} />
            {f}
          </li>
        ))}
      </ul>

      <Link
        to="/checkout/$planId"
        params={{ planId: plan.id }}
        className={`mt-6 rounded-lg py-3 text-center text-sm font-bold transition-all ${
          featured
            ? "bg-brand text-white hover:bg-brand-dark"
            : "border border-hairline text-brand-dark group-hover:border-brand group-hover:bg-brand group-hover:text-white"
        }`}
      >
        Buy now
      </Link>
    </div>
  );
}

function SpecCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[9px] font-bold uppercase tracking-widest text-ink-mute">{label}</div>
      <div className="mt-0.5 font-mono text-[11px] font-bold text-brand-dark">{value}</div>
    </div>
  );
}

/* ---------------------------------- VPS ---------------------------------- */

function VpsSection() {
  const vps = PLANS.filter((p) => p.category === "vps");
  return (
    <section id="vps" className="relative bg-brand-dark py-24 text-white">
      <div className="pointer-events-none absolute inset-0 opacity-30">
        <div className="absolute left-1/2 top-0 h-96 w-[600px] -translate-x-1/2 rounded-full bg-brand/30 blur-3xl" />
      </div>
      <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2 md:items-end">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-accent">Premium VPS</div>
            <h2 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Bare-metal power.<br />Cloud-grade flexibility.
            </h2>
          </div>
          <p className="text-white/60">
            KVM virtualization on Intel Xeon Platinum. Dedicated vCPU, ECC RAM, NVMe Gen4 RAID-10 storage and a 1 Gbps port on every node. Deployed in Mumbai in under 60 seconds.
          </p>
        </div>

        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {vps.map((p) => <VpsCard key={p.id} plan={p} />)}
        </div>
      </div>
    </section>
  );
}

function VpsCard({ plan }: { plan: Plan }) {
  const featured = plan.popular;
  return (
    <div
      className={`relative flex flex-col rounded-2xl border p-6 transition-all ${
        featured
          ? "border-brand-accent/60 bg-white/[0.06] shadow-2xl"
          : "border-white/10 bg-white/[0.03] hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.06]"
      }`}
    >
      {featured && (
        <div className="absolute -top-3 right-4 rounded-full bg-brand-accent px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-dark">
          Best value
        </div>
      )}
      <div className="flex items-center gap-2 text-brand-accent">
        <Server className="size-4" />
        <span className="text-[11px] font-bold uppercase tracking-wider">{plan.name}</span>
      </div>
      <div className="mt-4 flex items-baseline gap-1">
        <span className="text-4xl font-extrabold tracking-tight">{inr(plan.priceInr)}</span>
        <span className="text-sm text-white/50">/mo</span>
      </div>
      <p className="mt-1 text-xs text-white/50">{plan.tagline}</p>

      <div className="mt-5 space-y-2.5 border-t border-white/10 pt-5 text-sm">
        <SpecRow icon={<Cpu className="size-3.5" />} label="CPU" value={`${plan.specs.vcpu} vCPU`} />
        <SpecRow icon={<Activity className="size-3.5" />} label="RAM" value={`${plan.specs.ramGb} GB DDR4`} />
        <SpecRow icon={<HardDrive className="size-3.5" />} label="Disk" value={`${plan.specs.storageGb} GB NVMe`} />
        <SpecRow icon={<Wifi className="size-3.5" />} label="B/W" value={`${plan.specs.bandwidthTb} TB @ 1 Gbps`} />
      </div>

      <Link
        to="/checkout/$planId"
        params={{ planId: plan.id }}
        className={`mt-6 rounded-lg py-3 text-center text-sm font-bold transition-all ${
          featured ? "bg-brand-accent text-brand-dark hover:brightness-110" : "bg-white/10 text-white hover:bg-white hover:text-brand-dark"
        }`}
      >
        Deploy now
      </Link>
    </div>
  );
}

function SpecRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-white/50">
        {icon}
        <span className="text-[11px] font-bold uppercase tracking-wider">{label}</span>
      </span>
      <span className="font-mono text-[13px] text-white">{value}</span>
    </div>
  );
}

/* --------------------------------- FEATURES --------------------------------- */

function FeatureGrid() {
  const items = [
    { icon: Zap, title: "Instant activation", body: "Credentials delivered in under 60 seconds. IP, nameservers, panel URL — all in your dashboard." },
    { icon: Terminal, title: "Full root & SSH", body: "KVM VPS with root access, custom OS templates, one-click reinstall and console." },
    { icon: Shield, title: "DDoS protected", body: "Every node sits behind enterprise DDoS filtering with automatic mitigation." },
    { icon: HardDrive, title: "NVMe Gen4 RAID-10", body: "10× faster than standard SSD. Redundant across 4 drives on every hypervisor." },
    { icon: Lock, title: "Daily backups", body: "Automated snapshot backups on all cloud & VPS plans, restore in one click." },
    { icon: Headphones, title: "Human support 24×7", body: "Real engineers on WhatsApp, ticket & email. First response under 5 minutes." },
  ];
  return (
    <section className="bg-surface py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader eyebrow="Platform" title="Engineered for uptime" sub="Every product on HyperHost inherits the same infrastructure — the difference is only in scale." />
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-hairline bg-hairline md:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <div key={it.title} className="group bg-white p-8 transition-colors hover:bg-brand/[0.03]">
              <div className="grid size-11 place-items-center rounded-xl bg-brand/10 text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                <it.icon className="size-5" />
              </div>
              <h3 className="mt-5 text-lg font-extrabold text-brand-dark">{it.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{it.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------- DATACENTERS -------------------------------- */

function Datacenters() {
  const nodes = [
    { code: "BOM-01", city: "Mumbai", note: "Primary hub · 100 Gbps uplink", primary: true },
    { code: "BLR-02", city: "Bengaluru", note: "South India · Low latency" },
    { code: "DEL-01", city: "Delhi NCR", note: "North India gateway" },
    { code: "SIN-01", city: "Singapore", note: "APAC edge" },
    { code: "FRA-02", city: "Frankfurt", note: "EU distribution" },
    { code: "NYC-03", city: "New York", note: "Americas edge" },
  ];
  return (
    <section className="bg-white py-24">
      <div className="mx-auto grid max-w-7xl gap-14 px-6 lg:grid-cols-2 lg:items-center lg:px-8">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand">Global network</div>
          <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-brand-dark sm:text-5xl">Localized performance.</h2>
          <p className="mt-4 max-w-md text-ink-soft">
            Tier-IV certified datacenters positioned for &lt; 30 ms latency to every major Indian metro, plus global edges for international audiences.
          </p>
          <div className="mt-8 space-y-2.5">
            {nodes.map((n) => (
              <div key={n.code} className="flex items-center gap-4 rounded-xl border border-hairline bg-surface px-4 py-3 transition-colors hover:border-brand/40">
                <div className={`grid size-10 shrink-0 place-items-center rounded-lg font-mono text-[10px] font-bold ${n.primary ? "bg-brand text-white" : "bg-white text-brand-dark ring-1 ring-hairline"}`}>
                  {n.code}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-brand-dark">{n.city}</div>
                  <div className="truncate text-xs text-ink-mute">{n.note}</div>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  <span className="size-1.5 rounded-full bg-emerald-500" /> Online
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative aspect-square overflow-hidden rounded-3xl bg-gradient-to-br from-brand-dark to-[oklch(0.28_0.06_265)] p-8">
          <svg className="absolute inset-0 h-full w-full opacity-30" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" fill="currentColor" className="text-white/40" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#dots)" />
          </svg>
          {/* Node dots */}
          {[
            { top: "58%", left: "62%", delay: "0s" },
            { top: "70%", left: "60%", delay: ".4s" },
            { top: "38%", left: "56%", delay: ".8s" },
            { top: "62%", left: "70%", delay: "1.2s" },
            { top: "34%", left: "44%", delay: ".2s" },
            { top: "40%", left: "22%", delay: ".6s" },
          ].map((n, i) => (
            <div key={i} className="absolute" style={{ top: n.top, left: n.left }}>
              <span className="absolute inset-0 -m-2 animate-ping rounded-full bg-brand-accent/50" style={{ animationDelay: n.delay }} />
              <span className="relative block size-3 rounded-full bg-brand-accent shadow-[0_0_20px_var(--brand-accent)]" />
            </div>
          ))}
          <div className="absolute bottom-6 left-6 right-6 rounded-xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur">
            <div className="flex items-center justify-between text-white">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-white/50">Total Network</div>
                <div className="mt-1 font-mono text-lg font-extrabold">6 regions · 100 Gbps</div>
              </div>
              <Globe2 className="size-8 text-brand-accent" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------ FAQ ------------------------------------ */

const faqs = [
  { q: "How fast will I receive my hosting or VPS details?", a: "The moment your UPI payment is verified. Login URL, username, password, server IP and nameservers appear in your client area — and we also ping you on WhatsApp." },
  { q: "Do I get full root access on the VPS?", a: "Yes. Every VPS ships with full root / SSH, dedicated IPv4, free IPv6 and a rescue console. Reinstall or reboot anytime from the panel." },
  { q: "Which payment methods do you accept?", a: "UPI (GPay, PhonePe, Paytm), Net Banking, Credit / Debit cards, and international cards. All checkouts are SSL-secured." },
  { q: "Is there a money-back guarantee?", a: "Yes. 7-day money-back on shared & cloud hosting, 48-hour money-back on VPS if you're not satisfied." },
  { q: "Can I migrate from another host?", a: "Absolutely. We offer free cPanel-to-cPanel migrations on all shared & cloud plans with zero downtime." },
];

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="bg-surface py-24">
      <div className="mx-auto max-w-3xl px-6 lg:px-8">
        <SectionHeader eyebrow="FAQ" title="Common questions" sub="Everything you need to know before you deploy." />
        <div className="mt-12 space-y-3">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className={`overflow-hidden rounded-xl border transition-all ${isOpen ? "border-brand/40 bg-white shadow-sm" : "border-hairline bg-white"}`}>
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="font-bold text-brand-dark">{f.q}</span>
                  <ChevronDown className={`size-4 shrink-0 text-ink-mute transition-transform ${isOpen ? "rotate-180 text-brand" : ""}`} />
                </button>
                {isOpen && (
                  <div className="px-6 pb-6 text-sm leading-relaxed text-ink-soft">{f.a}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------- CTA ---------------------------------- */

function CtaBand() {
  return (
    <section className="relative overflow-hidden bg-brand-dark py-20 text-white">
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute left-1/4 top-0 h-96 w-96 rounded-full bg-brand/40 blur-3xl" />
        <div className="absolute right-1/4 bottom-0 h-96 w-96 rounded-full bg-brand-accent/20 blur-3xl" />
      </div>
      <div className="relative mx-auto flex max-w-5xl flex-col items-center gap-8 px-6 text-center lg:px-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-accent">
          <Award className="size-3.5" /> 7-day money-back guarantee
        </div>
        <h2 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
          Launch faster. Sleep better.<br />Hosting that gets out of your way.
        </h2>
        <p className="max-w-xl text-white/60">
          Join 2,400+ Indian developers and businesses running production workloads on HyperHost.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/plan-finder" className="rounded-xl bg-white px-7 py-4 font-bold text-brand-dark shadow-2xl transition-transform hover:-translate-y-0.5">
            Find my plan
          </Link>
          <Link to="/hosting" className="rounded-xl border border-white/20 bg-white/5 px-7 py-4 font-bold text-white backdrop-blur transition-colors hover:bg-white/10">
            Browse hosting
          </Link>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- SHARED --------------------------------- */

function SectionHeader({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="text-center">
      <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand">{eyebrow}</div>
      <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-brand-dark sm:text-5xl">{title}</h2>
      {sub && <p className="mx-auto mt-4 max-w-2xl text-ink-soft">{sub}</p>}
    </div>
  );
}
