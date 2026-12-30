import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { Server, ShieldCheck, Zap, Globe2, HeartHandshake, Cpu } from "lucide-react";
import { seoHead, breadcrumbLd, organizationLd } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () =>
    seoHead({
      path: "/about",
      title: "About HyperHost — Indian Cloud VPS & Hosting Company",
      description:
        "HyperHost (hyperhostbe.com) is an Indian cloud hosting company providing NVMe KVM VPS, cPanel web hosting and LiteSpeed cloud hosting with instant activation, UPI billing and 24×7 WhatsApp support.",
      keywords:
        "about hyperhost, hyper host company, hyperhostbe, indian vps provider, hyperhost review, who owns hyperhost",
      jsonLd: [
        organizationLd,
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "About HyperHost", path: "/about" },
        ]),
      ],
    }),
  component: AboutPage,
});

const PILLARS = [
  { icon: Zap, title: "60-second activation", body: "Orders are provisioned automatically the moment payment is verified — IP, root login and nameservers land in your inbox and dashboard." },
  { icon: Cpu, title: "Modern hardware only", body: "Ryzen 9, EPYC 9645, Ampere Altra and Xeon Gold nodes with NVMe Gen4 RAID-10 storage — no recycled SATA hardware." },
  { icon: Globe2, title: "India, Germany & USA", body: "Choose the region closest to your audience. Indian nodes keep latency under 20 ms across Mumbai, Delhi and Bengaluru." },
  { icon: ShieldCheck, title: "DDoS filtered network", body: "Every node sits behind enterprise DDoS mitigation with automatic attack detection and clean-traffic routing." },
  { icon: HeartHandshake, title: "WhatsApp-first support", body: "Real engineers answer on WhatsApp 24×7 in Hindi and English, with a typical first reply under five minutes." },
  { icon: Server, title: "Transparent Rupee pricing", body: "All prices are in INR with GST shown at checkout. No hidden setup fees, no surprise renewal jumps." },
];

function AboutPage() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteNav />
      <main className="container-page py-14">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">About us</p>
          <h1 className="mt-3 text-4xl font-extrabold text-brand-dark md:text-5xl">
            HyperHost — cloud VPS &amp; hosting built for India
          </h1>
          <p className="mt-4 text-lg text-ink-soft">
            HyperHost is an Indian cloud hosting brand operating at{" "}
            <strong>hyperhostbe.com</strong>. We sell NVMe KVM VPS servers, cPanel shared hosting and
            LiteSpeed cloud hosting to developers, agencies and small businesses across India, Nepal
            and Sri Lanka — with instant setup, UPI payments and human support.
          </p>
        </header>

        <section className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3" aria-label="Why HyperHost">
          {PILLARS.map(({ icon: Icon, title, body }) => (
            <article key={title} className="rounded-2xl border border-hairline bg-white p-6 shadow-sm">
              <Icon className="size-6 text-brand" aria-hidden="true" />
              <h2 className="mt-3 text-base font-bold text-brand-dark">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{body}</p>
            </article>
          ))}
        </section>

        <section className="mx-auto mt-14 max-w-3xl space-y-5 text-ink-soft">
          <h2 className="text-2xl font-extrabold text-brand-dark">What HyperHost offers</h2>
          <p>
            Our <Link to="/vps" className="font-semibold text-brand hover:underline">VPS hosting plans</Link>{" "}
            start at ₹699/month and include full root SSH access, a dedicated IPv4 address, custom OS
            templates (Ubuntu, Debian, AlmaLinux, Rocky, Windows on request), one-click reinstall and
            live start / stop / reboot controls from the client dashboard.
          </p>
          <p>
            Our <Link to="/hosting" className="font-semibold text-brand hover:underline">web hosting plans</Link>{" "}
            start at ₹49/month with cPanel, free SSL certificates, unlimited email accounts, daily
            backups and one-click WordPress — ideal for portfolios, business sites and small stores.
          </p>
          <p>
            Not sure which one fits? The{" "}
            <Link to="/plan-finder" className="font-semibold text-brand hover:underline">plan finder</Link>{" "}
            matches your budget, vCPU, RAM and storage requirement in one screen, and the{" "}
            <Link to="/dns-guide" className="font-semibold text-brand hover:underline">DNS guide</Link>{" "}
            walks you through pointing any domain to your new server.
          </p>
          <h2 className="pt-4 text-2xl font-extrabold text-brand-dark">Our commitments</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>99.99% network uptime target, measured over rolling 12 months.</li>
            <li>Credentials are only released after payment verification, for your protection.</li>
            <li>Renewal reminders are emailed 7, 3 and 1 days before a service expires.</li>
            <li>
              We do not host or promote gambling or illegal activity in India, Nepal or Sri Lanka — see our{" "}
              <Link to="/privacy" className="font-semibold text-brand hover:underline">privacy &amp; usage policy</Link>.
            </li>
          </ul>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
