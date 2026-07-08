import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Zap,
  ShieldCheck,
  Server,
  Globe2,
  Cpu,
  HardDrive,
  Wifi,
  Headphones,
  Check,
  Copy,
  ArrowRight,
  Lock,
  CreditCard,
  Terminal,
  MonitorCog,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

type Plan = {
  tag: string;
  name: string;
  price: string;
  featured?: boolean;
  features: string[];
  cta: string;
};

const hostingPlans: Plan[] = [
  {
    tag: "Beginner",
    name: "Web Starter",
    price: "$4.99",
    features: [
      "1 Website & Domain",
      "10 GB NVMe Storage",
      "Free SSL Certificate",
      "cPanel + 1-click WordPress",
      "Weekly Backups",
    ],
    cta: "Order Hosting",
  },
  {
    tag: "Most Popular",
    name: "Web Business",
    price: "$8.99",
    featured: true,
    features: [
      "Unlimited Websites",
      "100 GB NVMe Storage",
      "Free SSL + Free Domain",
      "Daily Backups & Staging",
      "Priority Email Support",
    ],
    cta: "Order Hosting",
  },
  {
    tag: "Agency",
    name: "Web Cloud",
    price: "$16.99",
    features: [
      "Unlimited Websites",
      "250 GB NVMe Storage",
      "Dedicated IP + SSL",
      "Free CDN & Malware Scan",
      "24/7 Priority Support",
    ],
    cta: "Order Hosting",
  },
];

type VpsPlan = {
  name: string;
  price: string;
  cpu: string;
  ram: string;
  disk: string;
  bandwidth: string;
  location: string;
  featured?: boolean;
};

const vpsPlans: VpsPlan[] = [
  {
    name: "Cloud VPS 1",
    price: "$5.99",
    cpu: "1 vCPU",
    ram: "2 GB RAM",
    disk: "50 GB NVMe",
    bandwidth: "2 TB Transfer",
    location: "US / EU / IN",
  },
  {
    name: "Cloud VPS 2",
    price: "$12.50",
    cpu: "2 vCPU",
    ram: "4 GB RAM",
    disk: "100 GB NVMe",
    bandwidth: "4 TB Transfer",
    location: "US / EU / IN / SG",
    featured: true,
  },
  {
    name: "Cloud VPS 4",
    price: "$24.99",
    cpu: "4 vCPU",
    ram: "8 GB RAM",
    disk: "200 GB NVMe",
    bandwidth: "6 TB Transfer",
    location: "US / EU / IN / SG",
  },
  {
    name: "Cloud VPS 8",
    price: "$45.00",
    cpu: "8 vCPU",
    ram: "16 GB RAM",
    disk: "400 GB NVMe",
    bandwidth: "10 TB Transfer",
    location: "US / EU / IN / SG / JP",
  },
];

const features = [
  {
    icon: Zap,
    title: "Instant Activation",
    body: "Servers are provisioned within 60 seconds of payment. Login details land in your inbox automatically.",
  },
  {
    icon: Terminal,
    title: "Full Root / SSH Access",
    body: "Complete control over your VPS. Install any OS, run any stack, reboot from the client area.",
  },
  {
    icon: ShieldCheck,
    title: "DDoS Protected",
    body: "Every node sits behind enterprise-grade DDoS filtering with automatic mitigation.",
  },
  {
    icon: Headphones,
    title: "24 / 7 Human Support",
    body: "Real engineers on WhatsApp, email and ticket — average first response under 5 minutes.",
  },
];

const datacenters = [
  { city: "Mumbai", code: "BOM-1", latency: "12 ms" },
  { city: "Singapore", code: "SIN-1", latency: "18 ms" },
  { city: "Frankfurt", code: "FRA-2", latency: "22 ms" },
  { city: "New York", code: "NYC-3", latency: "14 ms" },
  { city: "London", code: "LHR-1", latency: "20 ms" },
  { city: "Tokyo", code: "TYO-2", latency: "24 ms" },
];

const faqs = [
  {
    q: "How fast will I receive my hosting or VPS details?",
    a: "The moment your payment is confirmed. Login URL, username, password, server IP and nameservers are emailed instantly and also visible in your client area.",
  },
  {
    q: "Do I get full root access on the VPS?",
    a: "Yes. Every VPS ships with full root / SSH access, a dedicated IPv4, and free IPv6. Reinstall or reboot anytime from the panel.",
  },
  {
    q: "Which payment methods do you accept?",
    a: "UPI, Net Banking, Credit / Debit cards, PayPal and USDT / crypto. All checkouts are secured with 3D-Secure and SSL.",
  },
  {
    q: "Is there a money-back guarantee?",
    a: "Yes. 7-day money-back on shared hosting and 48-hour money-back on VPS if you are not satisfied.",
  },
];

function Index() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />
      <Hero />
      <StatsStrip />
      <HostingPricing />
      <VpsSection />
      <FeatureGrid />
      <Datacenters />
      <Faq />
      <CtaBand />
      <Footer />
    </div>
  );
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className="grid size-8 place-items-center rounded-lg bg-brand shadow-brand">
        <div className="size-3.5 rotate-45 rounded-[3px] bg-white" />
      </div>
      <span className={`text-xl font-extrabold tracking-tight ${light ? "text-white" : "text-brand-dark"}`}>
        HyperHost
      </span>
    </div>
  );
}

function Nav() {
  return (
    <nav className="sticky top-0 z-50 border-b border-hairline bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 lg:px-8">
        <Logo />
        <div className="hidden items-center gap-7 md:flex">
          <Link to="/hosting" className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">Web Hosting</Link>
          <Link to="/vps" className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">Cloud VPS</Link>
          <Link to="/plan-finder" className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">Plan Finder</Link>
          <Link to="/dns-guide" className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">DNS Guide</Link>
          <a href="#faq" className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">FAQ</a>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/auth"
            className="hidden text-sm font-semibold text-ink-soft transition-colors hover:text-brand sm:block"
          >
            Login
          </Link>
          <Link
            to="/dashboard"
            className="rounded-full bg-brand-dark px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-brand"
          >
            Client Portal
          </Link>
        </div>
      </div>
    </nav>
  );
}

function Hero() {
  return (
    <header className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-40 top-10 h-96 w-96 rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute right-0 top-40 h-[520px] w-[520px] rounded-full bg-brand-accent/10 blur-3xl" />
      </div>
      <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8 lg:py-28">
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-brand">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-brand" />
              </span>
              High Performance VPS Nodes
            </div>
            <h1 className="text-5xl font-extrabold leading-[1.05] tracking-tight text-brand-dark sm:text-6xl lg:text-[68px]">
              Fastest Hosting for <span className="text-brand">Modern Creators.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
              Instantly deploy VPS and Web Hosting. No more waiting — get your server IP,
              login credentials and nameservers delivered the moment you pay.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                to="/hosting"
                className="rounded-xl bg-brand px-8 py-4 font-bold text-white shadow-brand transition-all hover:-translate-y-0.5"
              >
                Get Started Now
              </Link>
              <Link
                to="/plan-finder"
                className="rounded-xl border border-hairline bg-white px-8 py-4 font-bold text-brand-dark transition-all hover:bg-surface-muted"
              >
                Find My Plan
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-6 text-xs font-semibold uppercase tracking-wider text-ink-mute">
              <div className="flex items-center gap-2">
                <Check className="size-4 text-brand" /> 99.9% Uptime SLA
              </div>
              <div className="flex items-center gap-2">
                <Check className="size-4 text-brand" /> 7-Day Refund
              </div>
              <div className="flex items-center gap-2">
                <Check className="size-4 text-brand" /> Free Migration
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 bg-gradient-to-tr from-brand/20 to-transparent blur-3xl" />
            <CredentialsCard />
          </div>
        </div>
      </div>
    </header>
  );
}

function CredentialsCard() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-brand-dark p-1 shadow-2xl">
      <div className="rounded-[14px] bg-brand-dark/95 p-6">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex gap-1.5">
            <div className="size-3 rounded-full bg-red-500/40" />
            <div className="size-3 rounded-full bg-amber-500/40" />
            <div className="size-3 rounded-full bg-emerald-500/40" />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
            Provisioning Complete
          </span>
        </div>

        <div className="space-y-5">
          <Field label="Instance IP Address">
            <span className="font-mono text-brand-accent">203.0.113.42</span>
            <button className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-white">
              <Copy className="size-3" /> COPY
            </button>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Username" simple>
              <span className="font-mono text-sm text-white">root_admin</span>
            </Field>
            <Field label="Password" simple>
              <span className="font-mono text-sm text-white">••••••••••••</span>
            </Field>
          </div>
          <Field label="Nameservers" column>
            <div className="font-mono text-xs text-slate-300">ns1.hyperhost.tech</div>
            <div className="font-mono text-xs text-slate-300">ns2.hyperhost.tech</div>
          </Field>
          <Field label="Login URL" simple>
            <span className="font-mono text-sm text-brand-accent">panel.hyperhost.tech</span>
          </Field>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  simple = false,
  column = false,
}: {
  label: string;
  children: React.ReactNode;
  simple?: boolean;
  column?: boolean;
}) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</label>
      <div
        className={`rounded-lg border border-white/10 bg-white/5 p-3 ${
          simple ? "" : column ? "space-y-1" : "flex items-center justify-between"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function StatsStrip() {
  const stats = [
    { v: "99.9%", l: "Uptime SLA" },
    { v: "60 s", l: "Provision Time" },
    { v: "6", l: "Global Regions" },
    { v: "24/7", l: "Human Support" },
  ];
  return (
    <section className="border-y border-hairline bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-2 divide-hairline md:grid-cols-4 md:divide-x">
        {stats.map((s) => (
          <div key={s.l} className="px-6 py-8 text-center">
            <div className="text-3xl font-extrabold tracking-tight text-brand-dark">{s.v}</div>
            <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-ink-mute">
              {s.l}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function HostingPricing() {
  return (
    <section id="hosting" className="bg-white py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader
          eyebrow="Shared Web Hosting"
          title="Pricing that scales with you"
          sub="Transparent billing, instant activation, 99.9% uptime guaranteed."
        />
        <div className="mt-16 grid gap-8 md:grid-cols-3">
          {hostingPlans.map((p) => (
            <HostingCard key={p.name} plan={p} />
          ))}
        </div>
      </div>
    </section>
  );
}

function HostingCard({ plan }: { plan: Plan }) {
  const featured = plan.featured;
  return (
    <div
      className={`relative flex flex-col rounded-2xl p-8 transition-all ${
        featured
          ? "border-2 border-brand bg-surface-muted shadow-brand"
          : "border border-hairline bg-white shadow-sm hover:border-brand/30"
      }`}
    >
      {featured && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
          {plan.tag}
        </div>
      )}
      {!featured && (
        <span className="text-xs font-bold uppercase tracking-wider text-brand">{plan.tag}</span>
      )}
      <h3 className="mt-2 text-2xl font-extrabold text-brand-dark">{plan.name}</h3>
      <div className="my-6 flex items-baseline gap-1">
        <span className="text-5xl font-extrabold tracking-tight text-brand-dark">{plan.price}</span>
        <span className="text-sm font-medium text-ink-mute">/mo</span>
      </div>
      <ul className="mb-8 space-y-4">
        {plan.features.map((f) => (
          <li key={f} className="flex items-center gap-3 text-sm text-ink-soft">
            <div
              className={`grid size-5 place-items-center rounded-full ${
                featured ? "bg-brand/10 text-brand" : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <Check className="size-3" strokeWidth={3} />
            </div>
            {f}
          </li>
        ))}
      </ul>
      <Link
        to="/hosting"
        className={`mt-auto rounded-lg py-3 text-center font-bold transition-all ${
          featured
            ? "bg-brand text-white shadow-brand hover:bg-brand-dark"
            : "border border-hairline text-brand-dark hover:border-brand hover:bg-brand hover:text-white"
        }`}
      >
        {plan.cta}
      </Link>
    </div>
  );
}

function VpsSection() {
  return (
    <section id="vps" className="bg-surface py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader
          eyebrow="Cloud VPS"
          title="High-performance VPS, full root access"
          sub="Deployed in 60 seconds. NVMe storage, dedicated IPv4, 1 Gbps port on every node."
        />
        <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {vpsPlans.map((p) => (
            <VpsCard key={p.name} plan={p} />
          ))}
        </div>
      </div>
    </section>
  );
}

function VpsCard({ plan }: { plan: VpsPlan }) {
  const featured = plan.featured;
  return (
    <div
      className={`relative flex flex-col rounded-2xl p-6 transition-all ${
        featured
          ? "border-2 border-brand bg-white shadow-brand"
          : "border border-hairline bg-white hover:border-brand/30 hover:-translate-y-0.5 hover:shadow-lg"
      }`}
    >
      {featured && (
        <div className="absolute -top-3 right-4 rounded-full bg-brand px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
          Best Value
        </div>
      )}
      <div className="flex items-center gap-2 text-brand">
        <Server className="size-4" />
        <span className="text-xs font-bold uppercase tracking-wider">{plan.name}</span>
      </div>
      <div className="my-5 flex items-baseline gap-1">
        <span className="text-4xl font-extrabold text-brand-dark">{plan.price}</span>
        <span className="text-sm font-medium text-ink-mute">/mo</span>
      </div>
      <ul className="mb-6 space-y-3 border-t border-hairline pt-5 font-mono text-xs text-ink-soft">
        <Spec icon={Cpu} label={plan.cpu} />
        <Spec icon={MonitorCog} label={plan.ram} />
        <Spec icon={HardDrive} label={plan.disk} />
        <Spec icon={Wifi} label={plan.bandwidth} />
        <Spec icon={Globe2} label={plan.location} />
      </ul>
      <Link
        to="/vps"
        className={`mt-auto flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-bold transition-all ${
          featured
            ? "bg-brand text-white shadow-brand hover:bg-brand-dark"
            : "border border-hairline text-brand-dark hover:border-brand hover:bg-brand hover:text-white"
        }`}
      >
        Deploy Now <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function Spec({ icon: Icon, label }: { icon: typeof Cpu; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <Icon className="size-3.5 text-brand" />
      <span>{label}</span>
    </li>
  );
}

function FeatureGrid() {
  return (
    <section className="bg-white py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader
          eyebrow="Why HyperHost"
          title="Built for developers, agencies and businesses"
          sub="Every plan ships with production-grade infrastructure and a real human on the other end."
        />
        <div className="mt-16 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="space-y-4">
              <div className="grid size-12 place-items-center rounded-xl border border-hairline bg-surface-muted text-brand shadow-sm">
                <f.icon className="size-6" strokeWidth={2} />
              </div>
              <h4 className="text-lg font-bold text-brand-dark">{f.title}</h4>
              <p className="text-sm leading-relaxed text-ink-soft">{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Datacenters() {
  return (
    <section id="network" className="bg-surface py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader
          eyebrow="Global Network"
          title="6 datacenters. One click away."
          sub="Choose the region closest to your audience and deploy with a single click."
        />
        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {datacenters.map((d) => (
            <div
              key={d.code}
              className="group flex items-center justify-between rounded-xl border border-hairline bg-white p-5 transition-all hover:border-brand hover:shadow-brand"
            >
              <div className="flex items-center gap-4">
                <div className="grid size-11 place-items-center rounded-lg bg-brand/10 text-brand">
                  <Globe2 className="size-5" />
                </div>
                <div>
                  <div className="font-bold text-brand-dark">{d.city}</div>
                  <div className="font-mono text-[10px] uppercase tracking-widest text-ink-mute">
                    {d.code}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-brand">{d.latency}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-mute">
                  Avg. Latency
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className="bg-white py-24">
      <div className="mx-auto max-w-4xl px-6 lg:px-8">
        <SectionHeader
          eyebrow="FAQ"
          title="Everything you need to know"
          sub="Have a question we didn't cover? Ping our support — response under 5 minutes."
        />
        <div className="mt-16 divide-y divide-hairline rounded-2xl border border-hairline bg-white">
          {faqs.map((f) => (
            <details key={f.q} className="group p-6">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-left font-bold text-brand-dark [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-muted text-brand transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-4 text-sm leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function CtaBand() {
  return (
    <section className="relative overflow-hidden bg-brand-dark py-20 text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-brand/40 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-brand-accent/30 blur-3xl" />
      </div>
      <div className="relative mx-auto flex max-w-5xl flex-col items-center gap-6 px-6 text-center lg:px-8">
        <h2 className="text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
          Deploy your server in the next 60 seconds.
        </h2>
        <p className="max-w-2xl text-lg text-slate-300">
          Pay once, credentials arrive instantly. No waiting on tickets, no manual setup.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/hosting"
            className="rounded-xl bg-white px-8 py-4 font-bold text-brand-dark transition-all hover:-translate-y-0.5"
          >
            Order Hosting
          </Link>
          <Link
            to="/vps"
            className="rounded-xl border border-white/20 bg-white/5 px-8 py-4 font-bold text-white backdrop-blur transition-all hover:bg-white/10"
          >
            Deploy a VPS
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-6 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-2">
            <Lock className="size-4" /> Secure Checkout
          </span>
          <span className="flex items-center gap-2">
            <CreditCard className="size-4" /> UPI · Card · Crypto
          </span>
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-4" /> 7-Day Refund
          </span>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-brand-dark py-16 text-slate-400">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo light />
            <p className="mt-4 max-w-sm text-sm leading-relaxed">
              HyperHost sells high-performance VPS and shared web hosting. Credentials, IP and
              nameservers are delivered the moment you pay.
            </p>
          </div>
          <FooterCol
            title="Product"
            links={["Web Hosting", "Cloud VPS", "Dedicated IP", "Free Migration"]}
          />
          <FooterCol
            title="Company"
            links={["Contact Support", "Status Page", "Terms of Service", "Privacy Policy"]}
          />
        </div>
        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 text-xs sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} HyperHost Cloud Solutions. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span className="font-mono uppercase tracking-widest">All systems operational</span>
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: string[] }) {
  return (
    <div>
      <h4 className="text-xs font-bold uppercase tracking-widest text-white">{title}</h4>
      <ul className="mt-4 space-y-2 text-sm">
        {links.map((l) => (
          <li key={l}>
            <a href="#" className="transition-colors hover:text-white">
              {l}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  sub,
}: {
  eyebrow: string;
  title: string;
  sub: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="text-xs font-bold uppercase tracking-widest text-brand">{eyebrow}</span>
      <h2 className="mt-3 text-balance text-4xl font-extrabold tracking-tight text-brand-dark sm:text-5xl">
        {title}
      </h2>
      <p className="mt-4 text-pretty text-ink-soft">{sub}</p>
    </div>
  );
}
