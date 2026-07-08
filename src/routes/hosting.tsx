import { createFileRoute } from "@tanstack/react-router";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { PlanCard } from "@/components/plan-card";
import { PLANS } from "@/lib/plans";

export const Route = createFileRoute("/hosting")({
  head: () => ({
    meta: [
      { title: "Web Hosting Plans — HyperHost cPanel & NVMe Cloud" },
      { name: "description", content: "Affordable cPanel shared hosting from ₹49/mo and NVMe LiteSpeed cloud hosting from ₹149/mo. Free SSL, daily backups, 99.99% uptime." },
      { property: "og:title", content: "Web Hosting — HyperHost" },
      { property: "og:description", content: "cPanel & NVMe Cloud hosting starting at ₹49/mo." },
    ],
  }),
  component: HostingPage,
});

function HostingPage() {
  const shared = PLANS.filter((p) => p.category === "shared");
  const cloud = PLANS.filter((p) => p.category === "cloud");
  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold text-brand-dark md:text-5xl">Web Hosting Plans</h1>
          <p className="mx-auto mt-3 max-w-2xl text-ink-soft">
            Free SSL, unlimited emails, 99.9% uptime & one-click WordPress — perfect for personal and business websites.
          </p>
        </div>

        <div className="mt-14">
          <h2 className="text-2xl font-bold text-brand-dark">cPanel Shared Hosting</h2>
          <p className="mt-1 text-sm text-ink-mute">Affordable & reliable cPanel plans for every budget.</p>
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {shared.map((p) => <PlanCard key={p.id} plan={p} />)}
          </div>
        </div>

        <div className="mt-16">
          <h2 className="text-2xl font-bold text-brand-dark">Hyper Cloud (NVMe + LiteSpeed)</h2>
          <p className="mt-1 text-sm text-ink-mute">Lightning-fast NVMe storage, LiteSpeed, and enterprise security.</p>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {cloud.map((p) => <PlanCard key={p.id} plan={p} />)}
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
