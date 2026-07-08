import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { supabase } from "@/integrations/supabase/client";
import { getPlan, inr } from "@/lib/plans";
import {
  LogOut, Server, Plus, Globe2, Receipt, LifeBuoy, User as UserIcon,
  ExternalLink, ChevronRight, Cpu, ShieldCheck, Clock,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Client Area — HyperHost" }] }),
  component: Dashboard,
});

type Order = {
  id: string;
  plan_id: string;
  status: string;
  amount_inr: number;
  billing: any;
  domain: string | null;
  created_at: string;
  activated_at: string | null;
};
type Profile = { full_name: string | null; email: string | null; phone: string | null; whatsapp: string | null };

function Dashboard() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      setEmail(u.user?.email ?? "");
      if (u.user?.id) {
        const { data: p } = await supabase.from("profiles").select("full_name, email, phone, whatsapp").eq("id", u.user.id).maybeSingle();
        setProfile((p as Profile) ?? { full_name: "", email: u.user.email ?? "", phone: "", whatsapp: "" });
      }
      const { data } = await supabase
        .from("orders")
        .select("id, plan_id, status, amount_inr, billing, domain, created_at, activated_at")
        .order("created_at", { ascending: false });
      setOrders((data as Order[]) ?? []);
    })();
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  const active = orders?.filter((o) => o.status === "active") ?? [];
  const unpaid = orders?.filter((o) => o.status === "pending_payment") ?? [];
  const review = orders?.filter((o) => o.status === "payment_review") ?? [];
  const domains = new Set((orders ?? []).map((o) => o.domain).filter(Boolean));
  const latestBilling = orders?.find((o) => o.billing?.address1)?.billing;
  const displayName = profile?.full_name || latestBilling?.fullName || email.split("@")[0] || "Client";

  return (
    <div className="min-h-screen bg-surface">
      <SiteNav />

      <div className="border-b border-hairline bg-white">
        <div className="mx-auto max-w-7xl px-6 py-8 lg:px-8">
          <h1 className="text-3xl font-extrabold text-brand-dark">My Dashboard</h1>
          <div className="mt-1 text-xs text-ink-mute">
            <Link to="/" className="hover:text-brand">Portal Home</Link>
            <span className="mx-1">/</span>
            <span className="text-ink-soft">Client Area</span>
          </div>
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-6 py-8 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          {/* LEFT SIDEBAR */}
          <aside className="space-y-6">
            <div className="rounded-2xl border border-hairline bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="flex size-11 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <UserIcon className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate font-bold text-brand-dark">{displayName}</div>
                  <div className="truncate text-xs text-ink-mute">{email}</div>
                </div>
              </div>

              {latestBilling ? (
                <div className="mt-4 space-y-0.5 text-sm text-ink-soft">
                  {latestBilling.address1 && <div>{latestBilling.address1}</div>}
                  {latestBilling.address2 && <div>{latestBilling.address2}</div>}
                  <div>{[latestBilling.city, latestBilling.state, latestBilling.postcode].filter(Boolean).join(", ")}</div>
                  {latestBilling.country && <div>{latestBilling.country}</div>}
                </div>
              ) : (
                <p className="mt-4 text-xs text-ink-mute">Place your first order to set a billing address.</p>
              )}

              <div className="mt-5 flex gap-2">
                <button className="flex-1 rounded-lg border border-brand/30 bg-brand/5 px-3 py-1.5 text-xs font-bold text-brand hover:bg-brand/10">Update</button>
                <button onClick={signOut} className="flex-1 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-ink-soft hover:bg-surface-muted">
                  <LogOut className="mr-1 inline size-3" /> Logout
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-hairline bg-white p-5 shadow-sm">
              <h3 className="font-bold text-brand-dark">Quick Actions</h3>
              <div className="mt-3 space-y-1 text-sm">
                <Link to="/hosting" className="flex items-center justify-between rounded-lg px-2 py-1.5 text-ink-soft hover:bg-brand/5 hover:text-brand"><span>🌐 Browse Hosting</span><ChevronRight className="size-4" /></Link>
                <Link to="/vps" className="flex items-center justify-between rounded-lg px-2 py-1.5 text-ink-soft hover:bg-brand/5 hover:text-brand"><span>🖥 Browse VPS</span><ChevronRight className="size-4" /></Link>
                <Link to="/plan-finder" className="flex items-center justify-between rounded-lg px-2 py-1.5 text-ink-soft hover:bg-brand/5 hover:text-brand"><span>🔍 Plan Finder</span><ChevronRight className="size-4" /></Link>
                <Link to="/dns-guide" className="flex items-center justify-between rounded-lg px-2 py-1.5 text-ink-soft hover:bg-brand/5 hover:text-brand"><span>📖 DNS Guide</span><ChevronRight className="size-4" /></Link>
              </div>
            </div>

            <div className="rounded-2xl border border-hairline bg-white p-5 shadow-sm">
              <h3 className="font-bold text-brand-dark">Support</h3>
              <p className="mt-2 text-xs text-ink-mute">Need help with your service?</p>
              <a href="https://wa.me/919999999999" target="_blank" rel="noopener noreferrer" className="mt-3 block rounded-lg bg-green-600 px-3 py-2 text-center text-xs font-bold text-white hover:bg-green-700">
                💬 WhatsApp Support
              </a>
            </div>
          </aside>

          {/* MAIN COLUMN */}
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard icon={<Server className="size-4" />} value={active.length} label="Services" accent="brand" />
              <StatCard icon={<Globe2 className="size-4" />} value={domains.size} label="Domains" accent="sky" />
              <StatCard icon={<Receipt className="size-4" />} value={unpaid.length + review.length} label="Unpaid Invoices" accent="amber" />
              <StatCard icon={<LifeBuoy className="size-4" />} value={0} label="Tickets" accent="violet" />
            </div>

            {/* Attention needed */}
            {(unpaid.length > 0 || review.length > 0) && (
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/50 p-5">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <Clock className="size-4" /> Needs your attention
                </div>
                <div className="mt-3 space-y-2">
                  {unpaid.map((o) => (
                    <Link key={o.id} to="/pay/$orderId" params={{ orderId: o.id }} className="flex items-center justify-between rounded-lg border border-amber-200 bg-white p-3 text-sm hover:border-amber-400">
                      <div><b>#{o.id.slice(0, 8).toUpperCase()}</b> · {getPlan(o.plan_id)?.name} · <span className="text-amber-700">Payment pending</span></div>
                      <span className="rounded bg-amber-500 px-3 py-1 text-xs font-bold text-white">Pay now →</span>
                    </Link>
                  ))}
                  {review.map((o) => (
                    <Link key={o.id} to="/orders/$orderId" params={{ orderId: o.id }} className="flex items-center justify-between rounded-lg border border-blue-200 bg-white p-3 text-sm hover:border-blue-400">
                      <div><b>#{o.id.slice(0, 8).toUpperCase()}</b> · {getPlan(o.plan_id)?.name} · <span className="text-blue-700">Payment under review</span></div>
                      <span className="rounded bg-blue-500 px-3 py-1 text-xs font-bold text-white">View →</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Active Products / Services */}
            <div className="overflow-hidden rounded-2xl border border-hairline bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-hairline bg-surface-muted px-5 py-3">
                <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark">Your Active Products / Services</h2>
                <Link to="/hosting" className="inline-flex items-center gap-1 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-brand">
                  <Plus className="size-3" /> New Order
                </Link>
              </div>

              {orders === null && <div className="p-10 text-center text-sm text-ink-mute">Loading…</div>}

              {orders && active.length === 0 && (
                <div className="p-10 text-center">
                  <Server className="mx-auto size-10 text-brand/30" />
                  <p className="mt-3 font-semibold text-ink">No active services yet.</p>
                  <p className="mt-1 text-xs text-ink-mute">Order your first plan to get started.</p>
                  <Link to="/plan-finder" className="mt-4 inline-block rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand">Find your plan</Link>
                </div>
              )}

              <div className="divide-y divide-hairline">
                {active.map((o) => {
                  const plan = getPlan(o.plan_id);
                  const isVps = plan?.category === "vps";
                  return (
                    <Link
                      key={o.id}
                      to="/orders/$orderId"
                      params={{ orderId: o.id }}
                      className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-brand/5"
                    >
                      <div className={`flex size-11 items-center justify-center rounded-xl ${isVps ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"}`}>
                        {isVps ? <Cpu className="size-5" /> : <Server className="size-5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <div className="truncate font-bold text-brand-dark">{plan?.name ?? o.plan_id}</div>
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${isVps ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"}`}>{plan?.category}</span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-ink-mute">
                          {o.domain ? o.domain + " · " : ""}Since {new Date(o.activated_at ?? o.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-sm font-bold text-brand-dark">{inr(o.amount_inr)}</div>
                        <div className="text-[10px] text-ink-mute uppercase">{o.billing?.cycle ?? "monthly"}</div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-green-700">
                        <ShieldCheck className="size-3" /> Active
                      </span>
                      <ExternalLink className="size-4 text-ink-mute" />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Order history */}
            {orders && orders.length > active.length && (
              <div className="overflow-hidden rounded-2xl border border-hairline bg-white shadow-sm">
                <div className="border-b border-hairline bg-surface-muted px-5 py-3">
                  <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark">Recent Orders</h2>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-white text-xs uppercase text-ink-mute">
                    <tr>
                      <th className="px-5 py-2">Order</th>
                      <th className="px-5 py-2">Product</th>
                      <th className="px-5 py-2">Date</th>
                      <th className="px-5 py-2">Total</th>
                      <th className="px-5 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {orders.filter((o) => o.status !== "active").map((o) => (
                      <tr key={o.id} className="hover:bg-brand/5">
                        <td className="px-5 py-3"><Link to="/orders/$orderId" params={{ orderId: o.id }} className="font-mono text-xs font-bold text-brand hover:underline">#{o.id.slice(0, 8).toUpperCase()}</Link></td>
                        <td className="px-5 py-3">{getPlan(o.plan_id)?.name}</td>
                        <td className="px-5 py-3 text-xs text-ink-mute">{new Date(o.created_at).toLocaleDateString()}</td>
                        <td className="px-5 py-3 font-mono">{inr(o.amount_inr)}</td>
                        <td className="px-5 py-3"><OrderStatus status={o.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function StatCard({ icon, value, label, accent }: { icon: React.ReactNode; value: number; label: string; accent: "brand" | "sky" | "amber" | "violet" }) {
  const map = {
    brand: "text-brand bg-brand/10",
    sky: "text-sky-700 bg-sky-100",
    amber: "text-amber-700 bg-amber-100",
    violet: "text-violet-700 bg-violet-100",
  } as const;
  return (
    <div className="relative overflow-hidden rounded-2xl border border-hairline bg-white p-5 shadow-sm">
      <div className={`absolute right-4 top-4 flex size-8 items-center justify-center rounded-lg ${map[accent]}`}>{icon}</div>
      <div className="text-5xl font-extrabold text-brand">{value}</div>
      <div className="mt-2 text-sm font-semibold text-ink-soft">{label}</div>
    </div>
  );
}

function OrderStatus({ status }: { status: string }) {
  const m: Record<string, { l: string; c: string }> = {
    pending_payment: { l: "Unpaid", c: "bg-amber-100 text-amber-800" },
    payment_review: { l: "Under Review", c: "bg-blue-100 text-blue-700" },
    active: { l: "Active", c: "bg-green-100 text-green-700" },
    provisioning: { l: "Provisioning", c: "bg-slate-100 text-slate-700" },
  };
  const s = m[status] ?? { l: status, c: "bg-slate-100 text-slate-700" };
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${s.c}`}>{s.l}</span>;
}
