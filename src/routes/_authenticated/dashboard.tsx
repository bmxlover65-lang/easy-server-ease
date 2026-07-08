import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { supabase } from "@/integrations/supabase/client";
import { getPlan, inr } from "@/lib/plans";
import { LogOut, Server, Plus } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Client Dashboard — HyperHost" }] }),
  component: Dashboard,
});

type Order = {
  id: string;
  plan_id: string;
  status: string;
  amount_inr: number;
  domain: string | null;
  created_at: string;
};

function Dashboard() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [email, setEmail] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      setEmail(u.user?.email ?? "");
      const { data } = await supabase
        .from("orders")
        .select("id, plan_id, status, amount_inr, domain, created_at")
        .order("created_at", { ascending: false });
      setOrders((data as Order[]) ?? []);
    })();
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  const totalSpend = orders?.reduce((sum, o) => sum + o.amount_inr, 0) ?? 0;
  const active = orders?.filter((o) => o.status === "active").length ?? 0;

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-6xl px-6 py-10 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-brand-dark">My Dashboard</h1>
            <p className="mt-1 text-sm text-ink-mute">{email}</p>
          </div>
          <button onClick={signOut} className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-surface-muted">
            <LogOut className="size-4" /> Sign out
          </button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <Stat label="Active services" value={String(active)} />
          <Stat label="Total orders" value={String(orders?.length ?? 0)} />
          <Stat label="Monthly spend" value={inr(totalSpend)} />
        </div>

        <div className="mt-10 flex items-center justify-between">
          <h2 className="text-xl font-bold text-brand-dark">Your services</h2>
          <Link to="/hosting" className="inline-flex items-center gap-1 rounded-lg bg-brand-dark px-3 py-2 text-sm font-bold text-white hover:bg-brand">
            <Plus className="size-4" /> New order
          </Link>
        </div>

        {orders === null && <div className="mt-6 text-sm text-ink-mute">Loading…</div>}
        {orders && orders.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed border-hairline bg-white p-10 text-center">
            <Server className="mx-auto size-10 text-brand/50" />
            <p className="mt-3 font-semibold text-ink">No services yet.</p>
            <Link to="/plan-finder" className="mt-3 inline-block rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand">
              Find your first plan
            </Link>
          </div>
        )}

        <div className="mt-6 space-y-3">
          {orders?.map((o) => {
            const plan = getPlan(o.plan_id);
            return (
              <Link
                key={o.id}
                to="/orders/$orderId"
                params={{ orderId: o.id }}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-white p-4 hover:border-brand hover:shadow-brand"
              >
                <div>
                  <div className="font-bold text-brand-dark">{plan?.name ?? o.plan_id}</div>
                  <div className="text-xs text-ink-mute">
                    {o.domain ? o.domain + " · " : ""}Ordered {new Date(o.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${o.status === "active" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
                    {o.status}
                  </span>
                  <span className="font-mono text-sm text-ink-soft">{inr(o.amount_inr)}/mo</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-hairline bg-white p-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-mute">{label}</div>
      <div className="mt-1 text-2xl font-extrabold text-brand-dark">{value}</div>
    </div>
  );
}
