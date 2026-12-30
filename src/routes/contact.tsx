import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { MessageCircle, Mail, Clock, LifeBuoy } from "lucide-react";
import { WHATSAPP_HREF, WHATSAPP_DISPLAY } from "@/components/whatsapp-fab";
import { seoHead, breadcrumbLd, organizationLd, SUPPORT_EMAIL, canonical } from "@/lib/seo";

export const Route = createFileRoute("/contact")({
  head: () =>
    seoHead({
      path: "/contact",
      title: "Contact HyperHost Support — 24×7 WhatsApp & Email Help",
      description:
        "Talk to HyperHost support 24×7 on WhatsApp or email for VPS, cPanel hosting, billing and DNS help. Typical first response under 5 minutes, in Hindi or English.",
      keywords: "hyperhost support, hyperhost contact, vps support india, hosting help whatsapp",
      jsonLd: [
        organizationLd,
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ]),
        {
          "@context": "https://schema.org",
          "@type": "ContactPage",
          url: canonical("/contact"),
          name: "Contact HyperHost",
        },
      ],
    }),
  component: ContactPage,
});

function ContactPage() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteNav />
      <main className="container-page py-14">
        <header className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Contact</p>
          <h1 className="mt-3 text-4xl font-extrabold text-brand-dark md:text-5xl">Talk to HyperHost support</h1>
          <p className="mt-4 text-lg text-ink-soft">
            Pre-sales questions, billing, migrations or a server issue — our engineers reply 24×7,
            in Hindi or English. Support is WhatsApp-first, so please chat instead of calling.
          </p>
        </header>

        <div className="mx-auto mt-10 grid grid-cols-1 max-w-3xl gap-5 md:grid-cols-2">
          <a
            href={WHATSAPP_HREF}
            target="_blank"
            rel="noreferrer"
            className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-6 transition-colors hover:bg-emerald-500/[0.12]"
          >
            <MessageCircle className="size-6 text-emerald-600" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-brand-dark">WhatsApp (fastest)</h2>
            <p className="mt-1 text-sm text-ink-soft">{WHATSAPP_DISPLAY}</p>
            <p className="mt-2 text-sm text-ink-soft">Average first response under 5 minutes, 24×7.</p>
          </a>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="rounded-2xl border border-hairline bg-white p-6 shadow-sm transition-colors hover:border-brand/40"
          >
            <Mail className="size-6 text-brand" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-brand-dark">Email</h2>
            <p className="mt-1 text-sm text-ink-soft">{SUPPORT_EMAIL}</p>
            <p className="mt-2 text-sm text-ink-soft">Best for invoices, GST details and documentation.</p>
          </a>
          <div className="rounded-2xl border border-hairline bg-white p-6 shadow-sm">
            <Clock className="size-6 text-brand" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-brand-dark">Support hours</h2>
            <p className="mt-2 text-sm text-ink-soft">
              24 hours a day, 7 days a week, including public holidays. Provisioning and renewals are automated.
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-white p-6 shadow-sm">
            <LifeBuoy className="size-6 text-brand" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-brand-dark">Existing customer?</h2>
            <p className="mt-2 text-sm text-ink-soft">
              Sign in to your <Link to="/auth" className="font-semibold text-brand hover:underline">client portal</Link>{" "}
              to view credentials, reboot servers and download invoices.
            </p>
          </div>
        </div>

        <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-ink-soft">
          Looking for plans instead? Compare{" "}
          <Link to="/vps" className="font-semibold text-brand hover:underline">VPS hosting</Link> and{" "}
          <Link to="/hosting" className="font-semibold text-brand hover:underline">web hosting</Link>, or use the{" "}
          <Link to="/plan-finder" className="font-semibold text-brand hover:underline">plan finder</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
