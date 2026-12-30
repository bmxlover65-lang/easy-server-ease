import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { seoHead, breadcrumbLd } from "@/lib/seo";

export const Route = createFileRoute("/dns-guide")({
  head: () =>
    seoHead({
      path: "/dns-guide",
      title: "How to Point Your Domain — Nameserver & DNS Guide | HyperHost",
      description:
        "Step-by-step guide to change nameservers and DNS records at GoDaddy, Namecheap, Hostinger, BigRock and Cloudflare so your domain points to HyperHost hosting or VPS. Copyable NS, A, CNAME and MX records.",
      keywords:
        "change nameservers, dns setup guide, point domain to hosting, godaddy nameserver change, cloudflare dns hosting, hyperhost nameservers",
      type: "article",
      jsonLd: [
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "DNS & Domain Setup Guide", path: "/dns-guide" },
        ]),
      ],
    }),
  component: DnsGuide,
});

const NAMESERVERS = ["ns1.hyperhost.tech", "ns2.hyperhost.tech"];

const REGISTRAR_STEPS: Record<string, string[]> = {
  GoDaddy: [
    "Log in at godaddy.com → My Products → Domains.",
    "Click your domain → DNS → Nameservers.",
    "Click 'Change' and choose 'I'll use my own nameservers'.",
    "Paste ns1.hyperhost.tech and ns2.hyperhost.tech, then Save.",
  ],
  Namecheap: [
    "Log in → Domain List → Manage next to your domain.",
    "Under 'Nameservers', select 'Custom DNS'.",
    "Enter ns1.hyperhost.tech and ns2.hyperhost.tech.",
    "Click the green ✔ to save.",
  ],
  Hostinger: [
    "hPanel → Domains → your domain → DNS / Nameservers.",
    "Choose 'Change nameservers' → Use custom nameservers.",
    "Enter ns1.hyperhost.tech and ns2.hyperhost.tech → Save.",
  ],
  Cloudflare: [
    "Cloudflare dashboard → your domain → DNS → Records.",
    "Delete existing A/CNAME records that conflict.",
    "Add the A and CNAME records shown below (proxy status: DNS only).",
    "Or, at your registrar, change the nameservers to Cloudflare's, then let Cloudflare proxy HyperHost.",
  ],
  "Google Domains / Squarespace": [
    "Open Domains → your domain → DNS.",
    "Choose 'Custom name servers'.",
    "Enter ns1.hyperhost.tech and ns2.hyperhost.tech → Save.",
  ],
};

export default function DnsGuide() {
  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-4xl px-6 py-14 lg:px-8">
        <h1 className="text-4xl font-extrabold text-brand-dark md:text-5xl">Domain & DNS Setup Guide</h1>
        <p className="mt-3 text-ink-soft">
          Point your domain to HyperHost in a few minutes. Copy the records below and follow the steps for your registrar.
        </p>

        <div className="mt-8 rounded-2xl border border-hairline bg-white p-6">
          <h2 className="text-lg font-bold text-brand-dark">Nameservers (recommended)</h2>
          <p className="mt-1 text-sm text-ink-mute">Easiest option — HyperHost manages all your DNS records for you.</p>
          <div className="mt-4 space-y-2">
            {NAMESERVERS.map((ns) => <CopyRow key={ns} label="NS" value={ns} />)}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-hairline bg-white p-6">
          <h2 className="text-lg font-bold text-brand-dark">Or use individual DNS records</h2>
          <p className="mt-1 text-sm text-ink-mute">
            If you want to keep your existing DNS provider (e.g. Cloudflare), point these records at your HyperHost server IP.
            Replace <code className="rounded bg-surface-muted px-1 font-mono">YOUR_SERVER_IP</code> with the IP shown in your dashboard.
          </p>
          <div className="mt-4 space-y-2">
            <CopyRow label="A" value="@   IN  A   YOUR_SERVER_IP" />
            <CopyRow label="A" value="www IN  A   YOUR_SERVER_IP" />
            <CopyRow label="CNAME" value="mail IN CNAME  @" />
            <CopyRow label="MX" value="@   IN  MX  10  mail.yourdomain.com." />
            <CopyRow label="TXT (SPF)" value={`@   IN  TXT  "v=spf1 a mx ip4:YOUR_SERVER_IP ~all"`} />
          </div>
        </div>

        <div className="mt-8">
          <h2 className="text-2xl font-bold text-brand-dark">Registrar step-by-step</h2>
          <div className="mt-4 space-y-3">
            {Object.entries(REGISTRAR_STEPS).map(([name, steps]) => (
              <details key={name} className="group rounded-xl border border-hairline bg-white open:shadow-brand">
                <summary className="flex cursor-pointer items-center justify-between px-5 py-4 text-sm font-bold text-brand-dark">
                  {name}
                  <span className="text-xs text-ink-mute group-open:hidden">Open →</span>
                </summary>
                <ol className="list-decimal space-y-2 border-t border-hairline px-9 py-4 text-sm text-ink-soft">
                  {steps.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              </details>
            ))}
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-brand/30 bg-brand/5 p-4 text-sm text-ink">
          <strong>Propagation time:</strong> DNS changes usually apply within 15 minutes to 2 hours, and can take up to 24–48 hours worldwide.
          Track propagation at{" "}
          <a href="https://dnschecker.org" target="_blank" rel="noopener noreferrer" className="font-bold text-brand underline">dnschecker.org</a>.
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-lg border border-hairline bg-surface-muted px-3 py-2 font-mono text-sm">
      <span className="min-w-[70px] rounded bg-brand/10 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-brand">{label}</span>
      <code className="flex-1 truncate text-ink">{value}</code>
      <button
        onClick={() => {
          navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-semibold text-brand-dark hover:bg-brand hover:text-white"
      >
        {copied ? <><Check className="size-3" /> Copied</> : <><Copy className="size-3" /> Copy</>}
      </button>
    </div>
  );
}
