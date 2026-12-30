import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Check, Copy, ChevronDown, Cpu, HardDrive, Wifi, Shield, Zap, Terminal,
  Headphones, ArrowRight, Server, Globe2, Lock, Activity, Star,
} from "lucide-react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { PolicyNotice } from "@/components/policy-notice";
import { QuickPlanMatch } from "@/components/quick-plan-match";
import { AVAILABLE_PLANS, inr, isNvmeVps, isSsdVps, isWindowsVps, type Plan } from "@/lib/plans";
import { WORLD_LAND_PATH } from "@/lib/world-map";
import { seoHead, organizationLd, websiteLd, faqLd, serviceLd } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    seoHead({
      path: "/",
      title: "HyperHost — Cheap VPS & NVMe Cloud Hosting in India | Instant Setup",
      description:
        "HyperHost is India's fast NVMe cloud host: KVM VPS from ₹950/mo, cPanel web hosting from ₹49/mo, instant 60-second activation, UPI billing, free SSL and 24×7 WhatsApp support.",
      keywords:
        "hyperhost, hyper host, hyperhost india, vps hosting india, cheap vps india, nvme vps, kvm vps, cpanel hosting india, linux vps, web hosting india, buy vps with upi",
      jsonLd: [
        organizationLd,
        websiteLd,
        serviceLd({
          name: "HyperHost VPS & Web Hosting",
          description:
            "NVMe KVM VPS servers, cPanel shared hosting and LiteSpeed cloud hosting with instant activation and Indian UPI billing.",
          path: "/",
          price: 49,
        }),
        faqLd([
          { q: "What is HyperHost?", a: "HyperHost (hyperhostbe.com) is an Indian cloud hosting brand selling NVMe KVM VPS servers, cPanel shared hosting and LiteSpeed cloud hosting with instant activation and 24×7 WhatsApp support." },
          { q: "How fast is a HyperHost VPS activated?", a: "Once your payment is verified, the VPS is created automatically and root login details — IP, SSH port, username and password — are emailed within about 60 seconds." },
          { q: "Which locations are available?", a: "VPS nodes are available in India (Mumbai), Germany and the United States, on Ryzen, EPYC, Ampere and Xeon Gold hardware." },
          { q: "Can I pay with UPI?", a: "Yes. HyperHost accepts UPI, bank transfer and card payments in Indian Rupees, with GST-compliant invoices." },
          { q: "Do I get full root access?", a: "Yes. Every KVM VPS ships with full root SSH access, custom OS templates, reinstall, reboot and console control from your dashboard." },
        ]),
      ],
    }),
  component: Index,
});

/* Annual = 20% off (2 months free effectively rounded) */
const ANNUAL_DISCOUNT = 0.2;

function Index() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteNav />
      <Hero />
      <QuickPlanMatch />
      <TrustBand />
      <TrustMarquee />
      <PricingSection />
      <VpsSection />
      <ComparisonTable />
      <FeatureGrid />
      <Testimonials />
      <Datacenters />
      <Faq />
      <CtaBand />
      <SiteFooter />
      <PolicyNotice />
    </div>
  );
}

/* ------------------------------ TRUST BAND ------------------------------- */

function TrustBand() {
  const stats = [
    { k: "2,400+", v: "Active customers" },
    { k: "99.99%", v: "Uptime last 12mo" },
    { k: "< 60s", v: "Avg. provision time" },
    { k: "4.9 / 5", v: "Google reviews" },
  ];
  return (
    <section className="border-b border-hairline bg-white">
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-8 py-10 sm:grid-cols-4 sm:py-12">
        {stats.map((s, i) => (
          <div
            key={s.v}
            className={`flex flex-col ${i > 0 ? "sm:border-l sm:border-hairline sm:pl-6" : ""}`}
          >
            <div className="text-2xl font-extrabold tracking-tight text-brand-dark sm:text-3xl">
              {s.k}
            </div>
            <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-mute sm:text-[11px]">
              {s.v}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------ TRUST MARQUEE ------------------------------ */

function TrustMarquee() {
  const items = ["cPanel", "LiteSpeed", "CloudLinux", "Imunify360", "JetBackup", "Cloudflare", "WordPress", "Softaculous", "KVM", "AlmaLinux"];
  return (
    <div className="border-b border-hairline bg-white overflow-hidden">
      <div className="container-page flex items-center gap-6 py-5 sm:gap-8 sm:py-6">
        <div className="shrink-0 text-[9px] font-bold uppercase tracking-[0.2em] text-ink-mute sm:text-[10px]">
          Powered<br className="sm:hidden" /> by
        </div>
        <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
          <div className="flex gap-10 animate-[marquee_35s_linear_infinite] whitespace-nowrap sm:gap-12">
            {[...items, ...items].map((n, i) => (
              <span key={i} className="text-base font-black tracking-tight text-brand-dark/40 hover:text-brand-dark transition-colors sm:text-lg">{n}</span>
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
    <section className="section-pad bg-white">
      <div className="container-page max-w-5xl">
        <SectionHeader eyebrow="Comparison" title="Why teams switch to HyperHost" sub="A quick side-by-side against typical Indian hosting providers." />
        <div className="mt-10 overflow-hidden rounded-2xl border border-hairline sm:mt-12">
          <div className="grid grid-cols-[1.4fr_1fr_1fr] bg-surface-muted">
            <div className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-ink-mute sm:px-6 sm:py-4 sm:text-[11px]">Feature</div>
            <div className="px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider text-brand sm:px-6 sm:py-4 sm:text-[11px]">HyperHost</div>
            <div className="px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider text-ink-mute sm:px-6 sm:py-4 sm:text-[11px]">Typical host</div>
          </div>
          {rows.map((r, i) => (
            <div key={r.f} className={`grid grid-cols-[1.4fr_1fr_1fr] items-center ${i % 2 ? "bg-surface/50" : "bg-white"}`}>
              <div className="px-4 py-3 text-xs font-semibold text-brand-dark sm:px-6 sm:py-4 sm:text-sm">{r.f}</div>
              <div className="px-2 py-3 text-center sm:px-6 sm:py-4">
                <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-1 text-[10px] font-bold text-brand sm:gap-1.5 sm:px-3 sm:text-xs">
                  <Check className="size-3" strokeWidth={3} /> <span className="hidden sm:inline">Included</span>
                </span>
              </div>
              <div className="px-2 py-3 text-center text-[11px] text-ink-mute sm:px-6 sm:py-4 sm:text-xs">{r.others}</div>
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
    <section className="section-pad bg-surface">
      <div className="container-page">
        <SectionHeader eyebrow="Customers" title={<>Built for <span className="serif-accent text-brand">developers</span> &amp; teams</>} sub="2,400+ Indian creators run production workloads on HyperHost." />
        <div className="mt-10 grid grid-cols-1 gap-5 sm:mt-14 sm:gap-6 md:grid-cols-3">
          {quotes.map((t) => (
            <figure key={t.n} className="flex flex-col rounded-2xl border border-hairline bg-white p-6 transition-all hover:-translate-y-1 hover:shadow-xl sm:p-8">
              <div className="flex gap-0.5 text-brand-accent">
                {[0,1,2,3,4].map((i) => <Star key={i} className="size-4 fill-current" />)}
              </div>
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
        <div className="absolute -left-40 top-20 h-[420px] w-[420px] rounded-full bg-brand/10 blur-3xl lg:h-[520px] lg:w-[520px]" />
        <div className="absolute right-[-10%] top-40 h-[420px] w-[420px] rounded-full bg-brand-accent/10 blur-3xl lg:h-[520px] lg:w-[520px]" />
        <svg className="absolute inset-0 h-full w-full opacity-[0.04]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      <div className="container-page pt-5 pb-16 sm:pt-6 sm:pb-20 lg:pt-8 lg:pb-28">
        {/* Editorial top rail */}
        <div className="mb-8 flex items-center justify-between gap-3 border-b border-hairline pb-3 font-mono text-[9px] uppercase tracking-[0.18em] text-ink-mute sm:mb-10 sm:pb-4 sm:text-[11px] sm:tracking-[0.2em]">
          <span>Doc / Home_01</span>
          <span className="hidden md:inline">Est. 2024 · Mumbai, IN</span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            <span className="hidden xs:inline sm:inline">All systems operational</span>
            <span className="xs:hidden sm:hidden">Online</span>
          </span>
        </div>

        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand sm:mb-6 sm:text-[11px]">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-brand" />
              </span>
              India's fastest NVMe infrastructure
            </div>
            <h1 className="h-display">
              Deploy in <span className="serif-accent text-brand-dark">seconds.</span>
              <br />
              Scale with{" "}
              <span className="relative inline-block text-brand">
                confidence
                <svg className="absolute -bottom-1.5 left-0 h-2.5 w-full sm:-bottom-2 sm:h-3" viewBox="0 0 200 12" preserveAspectRatio="none">
                  <path d="M2 8 Q 50 2, 100 6 T 198 6" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
                </svg>
              </span>
              <span className="text-brand">.</span>
            </h1>
            <p className="mt-6 max-w-xl body-lg sm:mt-8">
              LiteSpeed-powered shared &amp; cloud hosting plus NVMe Gen4 root VPS —
              engineered for Indian developers. Instant provisioning, UPI billing,
              cPanel &amp; full SSH.{" "}
              <span className="font-mono text-sm text-brand-dark">From ₹49/mo.</span>
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-9 sm:gap-4">
              <Link to="/plan-finder" className="btn-primary group">
                Find my plan
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link to="/vps" className="btn-secondary">
                Compare VPS specs
              </Link>
            </div>

            <div className="mt-10 grid max-w-lg grid-cols-3 gap-3 sm:mt-12 sm:gap-4">
              {[
                { k: "99.99%", v: "Uptime SLA" },
                { k: "< 60s", v: "Provisioning" },
                { k: "24×7", v: "Support" },
              ].map((s) => (
                <div key={s.v} className="border-l-2 border-brand/40 pl-3">
                  <div className="text-lg font-extrabold tracking-tight text-brand-dark sm:text-xl">{s.k}</div>
                  <div className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-ink-mute sm:text-[10px]">{s.v}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <ServerConsole />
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
        <div className="flex items-center gap-2 border-b border-white/10 bg-white/5 px-4 py-2.5">
          <div className="size-2.5 rounded-full bg-red-500/70" />
          <div className="size-2.5 rounded-full bg-amber-500/70" />
          <div className="size-2.5 rounded-full bg-emerald-500/70" />
          <div className="ml-3 truncate font-mono text-[10px] tracking-wide text-white/40 sm:text-[11px]">
            root@hyperhost-bom-01:~
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-400 sm:text-[10px]">
            <span className="size-1.5 rounded-full bg-emerald-400" /> Online
          </div>
        </div>

        <div className="space-y-4 p-4 font-mono text-[12px] leading-relaxed sm:p-5 sm:text-[13px]">
          <div className="break-all">
            <span className="text-brand-accent">$</span>{" "}
            <span className="text-white/80">hyperhost provision --plan vps-6c --region bom</span>
          </div>
          <div className="text-emerald-400">✓ 6 vCPU · 32 GB DDR4 · 500 GB NVMe</div>

          <div className="grid grid-cols-2 gap-3">
            <MetricTile label="CPU" value={`${cpu}.${(tick * 3) % 10}%`} pct={cpu * 3} tone="brand" />
            <MetricTile label="NVMe I/O" value={`${io} MB/s`} pct={io} tone="accent" />
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <FieldRow label="IP" value="203.0.113.42" copyable />
            <FieldRow label="USER" value="root" />
            <FieldRow label="PASS" value="•••••••••••••" />
            <FieldRow label="NS1" value="ns1.hyperhost.tech" />
            <FieldRow label="NS2" value="ns2.hyperhost.tech" last />
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricTile({ label, value, pct, tone }: { label: string; value: string; pct: number; tone: "brand" | "accent" }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
      <div className="flex items-baseline justify-between gap-2">
        <div className="truncate text-[10px] font-bold uppercase tracking-wider text-white/40">{label}</div>
        <div className={`shrink-0 text-xs font-bold sm:text-sm ${tone === "brand" ? "text-brand-accent" : "text-emerald-300"}`}>{value}</div>
      </div>
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
        <div className={`h-full transition-all duration-700 ${tone === "brand" ? "bg-brand" : "bg-brand-accent"}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </div>
  );
}

function FieldRow({ label, value, copyable, last }: { label: string; value: string; copyable?: boolean; last?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-2 py-1.5 ${last ? "" : "border-b border-white/5"}`}>
      <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-white/40">{label}</span>
      <span className="flex min-w-0 items-center gap-2 text-white/85">
        <span className="truncate">{value}</span>
        {copyable && <Copy className="size-3 shrink-0 text-white/30" />}
      </span>
    </div>
  );
}

/* ---------------------------------- PRICING ---------------------------------- */

type Billing = "monthly" | "annual";

function BillingToggle({ value, onChange }: { value: Billing; onChange: (v: Billing) => void }) {
  return (
    <div className="mt-6 flex flex-col items-center gap-2 sm:mt-8">
      <div className="inline-flex items-center rounded-full border border-hairline bg-white p-1 shadow-sm">
        {(["monthly", "annual"] as const).map((b) => (
          <button
            key={b}
            onClick={() => onChange(b)}
            className={`relative rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all sm:px-6 ${
              value === b ? "bg-brand-dark text-white shadow-brand" : "text-ink-soft hover:text-brand-dark"
            }`}
          >
            {b === "monthly" ? "Monthly" : "Annual"}
            {b === "annual" && (
              <span className="ml-2 rounded-full bg-brand-accent/90 px-1.5 py-0.5 text-[9px] font-black text-brand-dark">
                −20%
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="text-[11px] text-ink-mute">
        {value === "annual" ? "Save 2 months when paid yearly" : "Cancel any time"}
      </div>
    </div>
  );
}

function priceFor(p: Plan, billing: Billing) {
  return billing === "annual" ? Math.round(p.priceInr * (1 - ANNUAL_DISCOUNT)) : p.priceInr;
}

function PricingSection() {
  const [tab, setTab] = useState<"shared" | "cloud">("cloud");
  const [billing, setBilling] = useState<Billing>("monthly");
  const list = AVAILABLE_PLANS.filter((p) => p.category === tab);
  return (
    <section id="hosting" className="section-pad bg-surface">
      <div className="container-page">
        <SectionHeader
          eyebrow="Web Hosting"
          title={<>Pricing for <span className="serif-accent text-brand">every</span> scale</>}
          sub="Billed in INR. Transparent pricing. No hidden costs. Cancel anytime."
        />

        <div className="mt-8 flex justify-center sm:mt-10">
          <div className="inline-flex rounded-full border border-hairline bg-white p-1">
            {(["shared", "cloud"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-wider transition-all sm:px-5 sm:text-xs ${
                  tab === t ? "bg-brand-dark text-white shadow-brand" : "text-ink-soft hover:text-brand-dark"
                }`}
              >
                {t === "shared" ? "cPanel Shared" : "NVMe Cloud"}
              </button>
            ))}
          </div>
        </div>

        <BillingToggle value={billing} onChange={setBilling} />

        <div className="mt-10 grid grid-cols-1 gap-5 sm:mt-12 sm:gap-6 md:grid-cols-2 lg:grid-cols-4">
          {list.map((p) => <PlanCard key={p.id} plan={p} billing={billing} />)}
        </div>
      </div>
    </section>
  );
}

function PlanCard({ plan, billing }: { plan: Plan; billing: Billing }) {
  const featured = plan.popular;
  const price = priceFor(plan, billing);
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
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand">
        {plan.category === "shared" ? "cPanel" : "Cloud NVMe"}
      </div>
      <h3 className="mt-2 h-card">{plan.name}</h3>
      <p className="mt-1 text-xs text-ink-mute">{plan.tagline}</p>

      <div className="mt-5 flex items-baseline gap-1">
        <span className="text-[38px] font-extrabold leading-none tracking-tight text-brand-dark sm:text-4xl">{inr(price)}</span>
        <span className="text-sm text-ink-mute">/mo</span>
      </div>
      {billing === "annual" && (
        <div className="mt-1 flex items-center gap-2 text-[11px]">
          <span className="text-ink-mute line-through">{inr(plan.priceInr)}</span>
          <span className="rounded-full bg-brand/10 px-2 py-0.5 font-bold text-brand">Save 20%</span>
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-2 rounded-lg border border-hairline bg-surface-muted p-3 text-[11px]">
        <SpecCell label="Sites" value={String(plan.specs.websites ?? "—")} />
        <SpecCell label="Storage" value={`${plan.specs.storageGb ?? "—"} GB`} />
        <SpecCell label="Bandwidth" value={String(plan.specs.bandwidth ?? "—")} />
        <SpecCell label="Panel" value={plan.specs.panel ?? "cPanel"} />
      </div>

      <ul className="mt-5 flex-1 space-y-2">
        {plan.features.slice(0, 6).map((f) => (
          <li key={f} className="flex items-center gap-2 text-xs text-ink-soft">
            <span className="grid size-4 shrink-0 place-items-center rounded-full bg-brand/10 text-brand">
              <Check className="size-2.5" strokeWidth={4} />
            </span>
            {f}
          </li>
        ))}
      </ul>

      <Link
        to="/checkout/$planId"
        params={{ planId: plan.id }}
        className={`mt-6 rounded-xl py-3 text-center text-sm font-bold transition-all ${
          featured
            ? "bg-brand text-white hover:bg-brand-dark"
            : "border border-hairline text-brand-dark group-hover:border-brand group-hover:bg-brand group-hover:text-white"
        }`}
      >
        Get {plan.name.split(" ")[0]}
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
  const [line, setLine] = useState<VpsLine>("nvme");
  const vps = AVAILABLE_PLANS.filter((p) =>
    line === "nvme" ? isNvmeVps(p) : line === "ssd" ? isSsdVps(p) : isWindowsVps(p));
  return (
    <section id="vps" className="section-pad relative overflow-hidden bg-brand-dark text-white">
      <div className="pointer-events-none absolute inset-0 opacity-30">
        <div className="absolute left-1/2 top-0 h-96 w-[600px] -translate-x-1/2 rounded-full bg-brand/30 blur-3xl" />
      </div>
      <div className="container-page relative">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:items-end">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-accent">Premium VPS</div>
            <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Bare-metal power.<br />
              <span className="serif-accent text-brand-accent">Cloud-grade</span> flexibility.
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-white/60 sm:text-base">
            KVM virtualization on Intel Xeon Platinum. Dedicated vCPU, ECC RAM, NVMe Gen4 RAID-10 storage and a 1 Gbps port on every node. Deployed in Mumbai in under 60 seconds.
          </p>
        </div>

        <div className="mt-8 flex justify-center">
          <div role="tablist" aria-label="VPS type" className="inline-flex max-w-full items-center rounded-full border border-white/15 bg-white/5 p-1 backdrop-blur">
            {VPS_LINES.map((l) => (
              <button
                key={l.id}
                role="tab"
                aria-selected={line === l.id}
                onClick={() => setLine(l.id)}
                className={`rounded-full px-3 py-2 text-[11px] font-bold uppercase tracking-wider transition-all sm:px-6 sm:text-xs ${
                  line === l.id ? "bg-brand-accent text-brand-dark" : "text-white/70 hover:text-white"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:mt-12 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
          {vps.map((p) => <VpsCard key={p.id} plan={p} />)}
        </div>
      </div>
    </section>
  );
}

type VpsLine = "nvme" | "ssd" | "windows";
const VPS_LINES: { id: VpsLine; label: string }[] = [
  { id: "nvme", label: "NVMe VPS" },
  { id: "ssd", label: "SSD VPS" },
  { id: "windows", label: "Windows RDP" },
];

function VpsCard({ plan }: { plan: Plan }) {
  const featured = plan.popular;
  const price = plan.priceInr;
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
        <span className="text-[38px] font-extrabold leading-none tracking-tight sm:text-4xl">{inr(price)}</span>
        <span className="text-sm text-white/50">/mo</span>
      </div>
      <p className="mt-1 text-xs text-white/50">{plan.tagline}</p>

      <div className="mt-5 space-y-2.5 border-t border-white/10 pt-5 text-sm">
        <SpecRow icon={<Cpu className="size-3.5" />} label="CPU" value={`${plan.specs.vcpu} vCPU`} />
        <SpecRow icon={<Activity className="size-3.5" />} label="RAM" value={`${plan.specs.ramGb} GB`} />
        <SpecRow icon={<HardDrive className="size-3.5" />} label="Disk" value={`${plan.specs.storageGb} GB ${isNvmeVps(plan) ? "NVMe" : "SSD"}`} />
        <SpecRow icon={<Wifi className="size-3.5" />} label="B/W" value={`${plan.specs.bandwidthTb} TB${plan.specs.network ? ` · ${plan.specs.network}` : ""}`} />
      </div>

      <ul className="mt-5 flex-1 space-y-1.5">
        {plan.features.slice(4, 8).map((f) => (
          <li key={f} className="flex items-center gap-2 text-[12px] text-white/60">
            <Check className="size-3 shrink-0 text-brand-accent" strokeWidth={3} />
            {f}
          </li>
        ))}
      </ul>

      <Link
        to="/checkout/$planId"
        params={{ planId: plan.id }}
        className={`mt-6 rounded-xl py-3 text-center text-sm font-bold transition-all ${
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
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-white/50">
        {icon}
        <span className="text-[11px] font-bold uppercase tracking-wider">{label}</span>
      </span>
      <span className="truncate font-mono text-[13px] text-white">{value}</span>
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
    <section className="section-pad bg-surface">
      <div className="container-page">
        <SectionHeader eyebrow="Platform" title={<>Engineered for <span className="serif-accent text-brand">uptime</span></>} sub="Every product on HyperHost inherits the same infrastructure — the difference is only in scale." />
        <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-hairline bg-hairline sm:mt-14 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <div key={it.title} className="group bg-white p-6 transition-colors hover:bg-brand/[0.03] sm:p-8">
              <div className="grid size-11 place-items-center rounded-xl bg-brand/10 text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                <it.icon className="size-5" />
              </div>
              <h3 className="mt-5 h-card">{it.title}</h3>
              <p className="mt-2 body-base">{it.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------- DATACENTERS -------------------------------- */

type DcNode = {
  code: string; city: string; country: string; note: string;
  lat: number; lon: number; baseLatency: number; primary?: boolean;
};

const DC_NODES: DcNode[] = [
  { code: "BOM-01", city: "Mumbai", country: "India", note: "Primary hub · 100 Gbps uplink · Tier-IV", lat: 19.07, lon: 72.87, baseLatency: 8, primary: true },
  { code: "BLR-02", city: "Bengaluru", country: "India", note: "South India edge · LiteSpeed cluster", lat: 12.97, lon: 77.59, baseLatency: 14 },
  { code: "DEL-01", city: "Delhi NCR", country: "India", note: "North India gateway · Anycast DNS", lat: 28.6, lon: 77.2, baseLatency: 22 },
  { code: "SIN-01", city: "Singapore", country: "SG", note: "APAC edge · Sub-sea cable landing", lat: 1.35, lon: 103.8, baseLatency: 62 },
  { code: "FRA-02", city: "Frankfurt", country: "DE", note: "EU distribution · DE-CIX peering", lat: 50.11, lon: 8.68, baseLatency: 118 },
  { code: "NYC-03", city: "New York", country: "US", note: "Americas edge · NYIIX peering", lat: 40.71, lon: -74, baseLatency: 184 },
];

function Datacenters() {
  const [tick, setTick] = useState(0);
  const [selected, setSelected] = useState<string>("BOM-01");
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1800);
    return () => clearInterval(id);
  }, []);

  // deterministic-ish jitter per tick
  const latencyOf = (n: DcNode) => n.baseLatency + ((tick * 7 + n.code.length * 3) % 5) - 2;
  const nodeStatus = (n: DcNode) => {
    const l = latencyOf(n);
    if (l < 30) return { tone: "text-emerald-400", dot: "bg-emerald-400", label: "Optimal" };
    if (l < 100) return { tone: "text-brand-accent", dot: "bg-brand-accent", label: "Fast" };
    return { tone: "text-amber-300", dot: "bg-amber-300", label: "Edge" };
  };

  const active = DC_NODES.find((n) => n.code === selected) ?? DC_NODES[0];
  const activeLatency = latencyOf(active);
  const throughput = 82 + ((tick * 11) % 18);
  const packetLoss = ((tick % 7) === 0 ? 0.02 : 0).toFixed(2);

  const toXY = (lat: number, lon: number) => ({
    left: `${((lon + 180) / 360) * 100}%`,
    top: `${((90 - lat) / 180) * 100}%`,
  });
  const project = (lat: number, lon: number) => ({
    x: ((lon + 180) / 360) * 1000,
    y: ((90 - lat) / 180) * 500,
  });
  const bom = project(19.07, 72.87);

  return (
    <section className="section-pad bg-surface">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <div className="eyebrow">Global network</div>
          <h2 className="mt-3 h-section">Localized <span className="serif-accent text-brand">performance</span>, worldwide.</h2>
          <p className="mx-auto mt-4 max-w-lg body-lg">
            Tier-IV certified datacenters with sub-30 ms latency across India, plus global edges for international audiences. Live from our network right now.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:mt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start lg:gap-8">
          {/* MAP CARD */}
          <div className="relative overflow-hidden rounded-3xl border border-hairline bg-gradient-to-br from-brand-dark via-brand-dark to-[oklch(0.16_0.05_265)] p-4 shadow-[0_30px_80px_-30px_oklch(0.22_0.05_265/0.55)] sm:p-6 lg:self-start">
            {/* dot pattern */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.18]"
              style={{
                backgroundImage: "radial-gradient(oklch(0.78 0.13 230 / 0.35) 1px, transparent 1px)",
                backgroundSize: "22px 22px",
              }}
            />
            {/* header rail */}
            <div className="relative flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.2em] text-white/45 sm:text-[11px]">
              <span>// anycast.hyperhost.net</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/70" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
                </span>
                Live
              </span>
            </div>

            {/* map */}
            <div className="relative mt-4 aspect-[1000/500] w-full">
              <svg viewBox="0 0 1000 500" xmlns="http://www.w3.org/2000/svg" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid meet">
                <defs>
                  <linearGradient id="landGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.78 0.13 230)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="oklch(0.55 0.22 264)" stopOpacity="0.14" />
                  </linearGradient>
                  <linearGradient id="arcGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="oklch(0.78 0.13 230)" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="oklch(0.78 0.13 230)" stopOpacity="0.15" />
                  </linearGradient>
                </defs>
                <path
                  d={WORLD_LAND_PATH}
                  fill="url(#landGrad)"
                  stroke="oklch(0.78 0.13 230 / 0.45)"
                  strokeWidth="0.5"
                  strokeLinejoin="round"
                />
                {/* arcs from Mumbai */}
                {DC_NODES.slice(1).map((n) => {
                  const p = project(n.lat, n.lon);
                  const mx = (bom.x + p.x) / 2;
                  const my = Math.min(bom.y, p.y) - 80;
                  const isActive = selected === n.code || selected === "BOM-01";
                  return (
                    <path
                      key={n.code}
                      d={`M ${bom.x} ${bom.y} Q ${mx} ${my} ${p.x} ${p.y}`}
                      fill="none"
                      stroke="url(#arcGrad)"
                      strokeOpacity={isActive ? 0.85 : 0.35}
                      strokeWidth={isActive ? 1.4 : 0.9}
                      strokeDasharray="4 5"
                      strokeLinecap="round"
                    >
                      <animate attributeName="stroke-dashoffset" from="0" to="-18" dur="1.6s" repeatCount="indefinite" />
                    </path>
                  );
                })}
              </svg>

              {/* pins */}
              {DC_NODES.map((n) => {
                const pos = toXY(n.lat, n.lon);
                const isSelected = selected === n.code;
                const isHovered = hovered === n.code;
                const st = nodeStatus(n);
                return (
                  <button
                    key={n.code}
                    onClick={() => setSelected(n.code)}
                    onMouseEnter={() => setHovered(n.code)}
                    onMouseLeave={() => setHovered(null)}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                    style={pos}
                    aria-label={`${n.city} datacenter`}
                  >
                    <span className={`absolute inset-0 -m-4 animate-ping rounded-full ${n.primary ? "bg-white/50" : "bg-brand-accent/60"}`} style={{ animationDuration: "2.4s" }} />
                    <span
                      className={`relative block rounded-full ring-2 transition-all duration-300 ${
                        isSelected
                          ? "size-4 bg-white ring-white/60 shadow-[0_0_30px_white]"
                          : n.primary
                          ? "size-3.5 bg-white ring-white/30 shadow-[0_0_20px_white]"
                          : "size-2.5 bg-brand-accent ring-white/25 shadow-[0_0_16px_var(--brand-accent)] group-hover:size-3.5"
                      }`}
                    />
                    {/* tooltip */}
                    <div
                      className={`pointer-events-none absolute left-1/2 top-full z-20 mt-3 min-w-[10rem] -translate-x-1/2 rounded-lg border border-white/10 bg-brand-dark/95 px-3 py-2 text-left shadow-xl backdrop-blur transition-all duration-200 ${
                        isHovered || isSelected ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/60">{n.code}</div>
                        <div className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold ${st.tone}`}>
                          <span className={`size-1.5 rounded-full ${st.dot}`} /> {latencyOf(n)}ms
                        </div>
                      </div>
                      <div className="mt-0.5 whitespace-nowrap text-xs font-bold text-white">{n.city}, {n.country}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* live stat rail */}
            <div className="relative mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:grid-cols-4 sm:gap-3">
              <LiveStat label="Regions" value="6" sub="live nodes" />
              <LiveStat label="Latency" value={`${activeLatency} ms`} sub={active.city} accent />
              <LiveStat label="Throughput" value={`${throughput}.${(tick * 3) % 10} Gbps`} sub="peak / 5m" />
              <LiveStat label="Packet loss" value={`${packetLoss}%`} sub="24h avg" />
            </div>
          </div>

          {/* DETAILS PANEL */}
          <div className="flex flex-col gap-3">
            <div className="rounded-2xl border border-hairline bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand">{active.code}</div>
                  <div className="mt-1 truncate text-xl font-extrabold tracking-tight text-brand-dark sm:text-2xl">
                    {active.city}<span className="text-ink-mute">, {active.country}</span>
                  </div>
                </div>
                <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  <span className="relative flex size-1.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500/70" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                  </span>
                  Online
                </div>
              </div>
              <p className="mt-3 text-sm text-ink-soft">{active.note}</p>
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-hairline pt-4">
                <MiniKPI label="RTT" value={`${activeLatency} ms`} />
                <MiniKPI label="Jitter" value={`${(tick % 3) + 1}.${tick % 9} ms`} />
                <MiniKPI label="Uplink" value="100 Gbps" />
                <MiniKPI label="IPv6" value="Anycast" />
              </div>
              {/* sparkline */}
              <div className="mt-4 flex items-end gap-0.5 h-10 rounded-lg bg-surface px-3 py-2">
                {Array.from({ length: 32 }).map((_, i) => {
                  const h = 6 + ((tick * 3 + i * 7 + active.baseLatency) % 22);
                  return <div key={i} className="w-full rounded-t-sm bg-brand/70" style={{ height: `${h}px` }} />;
                })}
              </div>
              <div className="mt-1.5 flex justify-between font-mono text-[9px] uppercase tracking-wider text-ink-mute">
                <span>-60s</span><span>latency · live</span><span>now</span>
              </div>
            </div>

            {/* node list */}
            <div className="rounded-2xl border border-hairline bg-white p-2">
              {DC_NODES.map((n) => {
                const isSelected = selected === n.code;
                const st = nodeStatus(n);
                return (
                  <button
                    key={n.code}
                    onClick={() => setSelected(n.code)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      isSelected ? "bg-brand/[0.06]" : "hover:bg-surface"
                    }`}
                  >
                    <div className={`grid size-9 shrink-0 place-items-center rounded-lg font-mono text-[10px] font-bold ${
                      isSelected ? "bg-brand text-white" : n.primary ? "bg-brand-dark text-white" : "bg-surface-muted text-brand-dark ring-1 ring-hairline"
                    }`}>
                      {n.code.slice(0, 3)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-brand-dark">{n.city}</div>
                      <div className="truncate text-[11px] text-ink-mute">{n.country} · {n.primary ? "Primary" : "Edge"}</div>
                    </div>
                    <div className={`shrink-0 text-right font-mono text-xs font-bold ${st.tone.replace("text-emerald-400", "text-emerald-600").replace("text-brand-accent", "text-brand").replace("text-amber-300", "text-amber-600")}`}>
                      {latencyOf(n)}ms
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function LiveStat({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className="relative min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 backdrop-blur">
      <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/50">{label}</div>
      <div className={`mt-0.5 truncate font-mono text-sm font-extrabold sm:text-base ${accent ? "text-emerald-400" : "text-white"}`}>{value}</div>
      <div className="truncate text-[10px] text-white/40">{sub}</div>
    </div>
  );
}

function MiniKPI({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface px-3 py-2">
      <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-ink-mute">{label}</div>
      <div className="mt-0.5 truncate font-mono text-sm font-extrabold text-brand-dark">{value}</div>
    </div>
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
    <section id="faq" className="section-pad bg-surface">
      <div className="container-page max-w-3xl">
        <SectionHeader eyebrow="FAQ" title={<>Common <span className="serif-accent text-brand">questions</span></>} sub="Everything you need to know before you deploy." />
        <div className="mt-10 space-y-3 sm:mt-12">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className={`overflow-hidden rounded-xl border transition-all ${isOpen ? "border-brand/40 bg-white shadow-sm" : "border-hairline bg-white"}`}>
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:px-6 sm:py-5"
                >
                  <span className="text-sm font-bold text-brand-dark sm:text-base">{f.q}</span>
                  <ChevronDown className={`size-4 shrink-0 text-ink-mute transition-transform ${isOpen ? "rotate-180 text-brand" : ""}`} />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-sm leading-relaxed text-ink-soft sm:px-6 sm:pb-6">{f.a}</div>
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
    <section className="relative overflow-hidden bg-brand-dark py-16 text-white sm:py-20">
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute left-1/4 top-0 h-96 w-96 rounded-full bg-brand/40 blur-3xl" />
        <div className="absolute right-1/4 bottom-0 h-96 w-96 rounded-full bg-brand-accent/20 blur-3xl" />
      </div>
      <div className="container-page relative flex max-w-5xl flex-col items-center gap-6 text-center sm:gap-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-brand-accent sm:text-[11px]">
          7-day money-back guarantee
        </div>
        <h2 className="max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
          Launch faster. Sleep better.<br />
          <span className="serif-accent text-brand-accent">Hosting</span> that gets out of your way.
        </h2>
        <p className="max-w-xl text-sm text-white/60 sm:text-base">
          Join 2,400+ Indian developers and businesses running production workloads on HyperHost.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/plan-finder" className="rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-brand-dark shadow-2xl transition-transform hover:-translate-y-0.5 sm:px-7 sm:py-4 sm:text-base">
            Find my plan
          </Link>
          <Link to="/hosting" className="rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-bold text-white backdrop-blur transition-colors hover:bg-white/10 sm:px-7 sm:py-4 sm:text-base">
            Browse hosting
          </Link>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- SHARED --------------------------------- */

function SectionHeader({ eyebrow, title, sub }: { eyebrow: string; title: React.ReactNode; sub?: string }) {
  return (
    <div className="text-center">
      <div className="eyebrow">{eyebrow}</div>
      <h2 className="mt-3 h-section">{title}</h2>
      {sub && <p className="mx-auto mt-4 max-w-2xl body-lg">{sub}</p>}
    </div>
  );
}
