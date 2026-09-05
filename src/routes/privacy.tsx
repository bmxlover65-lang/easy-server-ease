import { createFileRoute } from "@tanstack/react-router";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { ShieldCheck, AlertTriangle, Scale, Lock, MessageCircle } from "lucide-react";
import { WHATSAPP_HREF, WHATSAPP_DISPLAY } from "@/components/whatsapp-fab";
import { seoHead, breadcrumbLd } from "@/lib/seo";

const TITLE = "Privacy & Usage Policy — HyperHost";
const DESC =
  "HyperHost privacy, acceptable use and liability policy. We are a reseller: services are used at the customer's own risk and we do not promote gambling or illegal activity.";

export const Route = createFileRoute("/privacy")({
  head: () =>
    seoHead({
      path: "/privacy",
      title: TITLE,
      description: DESC,
      type: "article",
      jsonLd: [
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Privacy & Usage Policy", path: "/privacy" },
        ]),
      ],
    }),
  component: PrivacyPage,
});

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-hairline bg-white p-6 shadow-sm sm:p-7">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-xl bg-brand/10 text-brand">{icon}</span>
        <h2 className="h-card text-lg">{title}</h2>
      </div>
      <div className="mt-3 space-y-3 body-base">{children}</div>
    </section>
  );
}

function PrivacyPage() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteNav />
      <main className="container-page section-pad">
        <div className="mx-auto max-w-3xl">
          <p className="eyebrow">Legal</p>
          <h1 className="h-section mt-2">Privacy &amp; Usage Policy</h1>
          <p className="body-lg mt-3">
            This page explains how HyperHost handles your data, what our services may be used for,
            and the limits of our responsibility as a reseller.
          </p>

          <div className="mt-8 space-y-4">
            <Section icon={<AlertTriangle className="size-4.5" />} title="No promotion of gambling or illegal use">
              <p>
                HyperHost does not promote, endorse, sponsor, advertise or provide services for
                gambling, betting, or any activity that is illegal or restricted in India, Nepal,
                Sri Lanka or the customer's own jurisdiction.
              </p>
              <p>
                We have no role in any promotion, campaign or content published by customers on
                their servers. Such content is created and distributed solely by the customer.
              </p>
            </Section>

            <Section icon={<Scale className="size-4.5" />} title="Reseller status &amp; liability">
              <p>
                HyperHost operates as a <strong className="text-brand-dark">reseller</strong> of
                hosting and VPS infrastructure. We do not own the underlying datacenter platform;
                responsibility for the platform rests with the respective upstream owner/provider.
              </p>
              <p>
                All services are used <strong className="text-brand-dark">at the customer's own
                risk</strong>. HyperHost accepts no liability for any loss, downtime, data loss,
                legal action, penalty, or damage arising from a customer's use of the service.
              </p>
            </Section>

            <Section icon={<ShieldCheck className="size-4.5" />} title="Customer responsibility">
              <p>
                The customer is solely responsible for the content, applications, scripts, emails
                and data hosted on their server, for keeping credentials safe, and for complying
                with all applicable local and international laws.
              </p>
              <p>
                Accounts used for spam, phishing, malware, fraud, or any unlawful purpose may be
                suspended without refund.
              </p>
            </Section>

            <Section icon={<Lock className="size-4.5" />} title="Data we store">
              <p>
                We store only what is needed to deliver and support your service: your name, email,
                phone/WhatsApp number, billing address, order records and service credentials.
              </p>
              <p>
                We do not sell or rent your personal data. Credentials are shown only to the account
                owner after payment verification, and to authorised staff for support purposes.
              </p>
            </Section>

            <Section icon={<MessageCircle className="size-4.5" />} title="Contact">
              <p>
                Support is WhatsApp-only — please chat instead of calling.{" "}
                <a href={WHATSAPP_HREF} target="_blank" rel="noreferrer" className="font-bold text-brand hover:underline">
                  {WHATSAPP_DISPLAY}
                </a>
              </p>
            </Section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
