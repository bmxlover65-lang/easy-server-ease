import { createFileRoute } from "@tanstack/react-router";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { PlanCard } from "@/components/plan-card";
import { AVAILABLE_PLANS } from "@/lib/plans";
import { seoHead, breadcrumbLd, productListLd, serviceLd } from "@/lib/seo";

export const Route = createFileRoute("/hosting")({
  head: () =>
    seoHead({
      path: "/hosting",
      title: "Web Hosting India — cPanel & NVMe LiteSpeed from ₹49 | HyperHost",
      description:
        "Affordable HyperHost web hosting in India: cPanel shared hosting from ₹49/mo, NVMe LiteSpeed cloud hosting from ₹149/mo, free SSL, daily backups, one-click WordPress and 99.99% uptime.",
      keywords:
        "web hosting india, cheap cpanel hosting, nvme hosting, litespeed hosting, wordpress hosting india, hyperhost hosting, shared hosting ₹49",
      jsonLd: [
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Web Hosting", path: "/hosting" },
        ]),
        serviceLd({
          name: "HyperHost Web Hosting",
          description: "cPanel shared hosting and NVMe LiteSpeed cloud hosting for Indian websites.",
          path: "/hosting",
          price: 49,
        }),
        productListLd(
          "HyperHost Web Hosting Plans",
          "/hosting",
          AVAILABLE_PLANS.filter((p) => p.category === "shared" || p.category === "cloud").map((p) => ({
            name: `HyperHost ${p.name}`,
            description: p.tagline ?? `${p.name} web hosting with free SSL and daily backups`,
            price: p.priceInr,
          })),
        ),
      ],
    }),
  component: HostingPage,
});

function HostingPage() {
  const shared = AVAILABLE_PLANS.filter((p) => p.category === "shared");
  const cloud = AVAILABLE_PLANS.filter((p) => p.category === "cloud");
  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="w-full px-6 py-14 lg:px-10 xl:px-12">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold text-brand-dark md:text-5xl">Web Hosting Plans</h1>
          <p className="mx-auto mt-3 max-w-2xl text-ink-soft">
            Free SSL, unlimited emails, 99.9% uptime & one-click WordPress — perfect for personal and business websites.
          </p>
        </div>

        <div className="mt-14">
          <h2 className="text-2xl font-bold text-brand-dark">cPanel Shared Hosting</h2>
          <p className="mt-1 text-sm text-ink-mute">Affordable & reliable cPanel plans for every budget.</p>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {shared.map((p) => <PlanCard key={p.id} plan={p} />)}
          </div>
        </div>

        <div className="mt-16">
          <h2 className="text-2xl font-bold text-brand-dark">Hyper Cloud (NVMe + LiteSpeed)</h2>
          <p className="mt-1 text-sm text-ink-mute">Lightning-fast NVMe storage, LiteSpeed, and enterprise security.</p>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {cloud.map((p) => <PlanCard key={p.id} plan={p} />)}
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
