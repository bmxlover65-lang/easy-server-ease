import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { adminApproveOrder, adminRejectOrder, bootstrapAdmin } from "@/lib/orders.functions";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { getPlan, inr } from "@/lib/plans";
import { CheckCircle2, XCircle, Loader2, ShieldCheck, Server, User, LogOut, RefreshCw, Wrench } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin Console — HyperHost" }] }),
  component: AdminConsole,
});

type Order = {
  id: string;
  user_id: string;
  plan_id: string;
  status: string;
  amount_inr: number;
  billing: any;
  domain: string | null;
  created_at: string;
  activated_at: string | null;
};

function AdminConsole() {
  const navigate = useNavigate();
  const approve = useServerFn(adminApproveOrder);
  const reject = useServerFn(adminRejectOrder);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<"review" | "active" | "pending" | "all">("review");

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    setOrders((data as Order[]) ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      setEmail(u.user?.email ?? "");
      if (!u.user) { setIsAdmin(false); return; }
      const { data: ok } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      setIsAdmin(!!ok);
      if (ok) await load();
    })();
  }, [load]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/admin-login" });
  }

  async function doApprove(id: string) {
    setBusyId(id);
    try {
      await approve({ data: { orderId: id } });
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally { setBusyId(null); }
  }
  async function doReject(id: string) {
    const reason = prompt("Reason for rejecting (optional):") ?? "";
    setBusyId(id);
    try {
      await reject({ data: { orderId: id, reason } });
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally { setBusyId(null); }
  }

  if (isAdmin === null) {
    return <div className="min-h-screen bg-background"><SiteNav /><div className="p-20 text-center text-ink-mute">Checking access…</div></div>;
  }

  if (!isAdmin) {
    return <NotAdmin email={email} onOut={signOut} />;
  }

  const filtered = (orders ?? []).filter((o) => {
    if (tab === "review") return o.status === "payment_review";
    if (tab === "active") return o.status === "active";
    if (tab === "pending") return o.status === "pending_payment";
    return true;
  });
  const counts = {
    review: (orders ?? []).filter((o) => o.status === "payment_review").length,
    active: (orders ?? []).filter((o) => o.status === "active").length,
    pending: (orders ?? []).filter((o) => o.status === "pending_payment").length,
    all: (orders ?? []).length,
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-6xl px-6 py-10 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand">
              <ShieldCheck className="size-4" /> Admin Console
            </div>
            <h1 className="mt-1 text-3xl font-extrabold text-brand-dark">HyperHost Operations</h1>
            <p className="mt-1 text-sm text-ink-mute">Signed in as <strong>{email}</strong></p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={load} className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              <RefreshCw className="size-4" /> Refresh
            </button>
            <button onClick={signOut} className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              <LogOut className="size-4" /> Sign out
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-4">
          <TabCard active={tab === "review"} onClick={() => setTab("review")} label="Awaiting Verification" count={counts.review} accent="amber" />
          <TabCard active={tab === "pending"} onClick={() => setTab("pending")} label="Pending Payment" count={counts.pending} accent="slate" />
          <TabCard active={tab === "active"} onClick={() => setTab("active")} label="Active Services" count={counts.active} accent="green" />
          <TabCard active={tab === "all"} onClick={() => setTab("all")} label="All Orders" count={counts.all} accent="brand" />
        </div>

        <div className="mt-6 space-y-3">
          {orders === null && <div className="text-sm text-ink-mute">Loading…</div>}
          {orders && filtered.length === 0 && (
            <div className="rounded-xl border border-dashed border-hairline bg-white p-10 text-center text-sm text-ink-mute">
              No orders in this bucket.
            </div>
          )}
          {filtered.map((o) => {
            const plan = getPlan(o.plan_id);
            const p = o.billing?.payment ?? {};
            return (
              <div key={o.id} className="rounded-2xl border border-hairline bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-ink-mute">#{o.id.slice(0, 8).toUpperCase()}</span>
                      <StatusBadge status={o.status} />
                    </div>
                    <div className="mt-1 text-lg font-bold text-brand-dark">{plan?.name}</div>
                    <div className="text-xs text-ink-mute">
                      {o.domain} · {new Date(o.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-ink-mute">Amount</div>
                    <div className="text-xl font-extrabold text-brand-dark">{inr(o.amount_inr)}</div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 text-xs md:grid-cols-3">
                  <InfoBlock icon={<User className="size-3.5" />} title="Customer">
                    {o.billing?.fullName}<br />
                    {o.billing?.email}<br />
                    WA: {o.billing?.whatsapp}
                  </InfoBlock>
                  <InfoBlock icon={<Server className="size-3.5" />} title="Service">
                    {plan?.category?.toUpperCase()}<br />
                    Cycle: {o.billing?.cycle}<br />
                    Method: {o.billing?.paymentMethod?.toUpperCase()}
                  </InfoBlock>
                  <InfoBlock icon={<Wrench className="size-3.5" />} title="Payment claim">
                    {p.txnRef ? (
                      <>
                        Ref: <code className="font-mono">{p.txnRef}</code><br />
                        Via: {p.method?.toUpperCase()}<br />
                        {p.submittedAt && <>At: {new Date(p.submittedAt).toLocaleString()}</>}
                      </>
                    ) : (
                      <span className="text-ink-mute">Not yet submitted</span>
                    )}
                  </InfoBlock>
                </div>

                {o.status === "payment_review" && (
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-hairline pt-4">
                    <button
                      onClick={() => doReject(o.id)}
                      disabled={busyId === o.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <XCircle className="size-4" /> Reject
                    </button>
                    <button
                      onClick={() => doApprove(o.id)}
                      disabled={busyId === o.id}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      {busyId === o.id ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                      Approve & Provision
                    </button>
                  </div>
                )}

                {o.status === "active" && (
                  <div className="mt-4 border-t border-hairline pt-3 text-xs text-green-700">
                    ✓ Activated {o.activated_at ? new Date(o.activated_at).toLocaleString() : ""}
                    {" · "}
                    <Link to="/orders/$orderId" params={{ orderId: o.id }} className="font-bold text-brand hover:underline">View credentials</Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function NotAdmin({ email, onOut }: { email: string; onOut: () => void }) {
  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <div className="mx-auto max-w-md px-6 py-20 text-center">
        <ShieldCheck className="mx-auto size-12 text-brand/30" />
        <h1 className="mt-4 text-2xl font-extrabold text-brand-dark">Admin access required</h1>
        <p className="mt-2 text-sm text-ink-mute">
          You're signed in as <strong>{email || "guest"}</strong>. This account does not have admin privileges.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button onClick={onOut} className="rounded-lg border border-hairline bg-white px-4 py-2 text-sm font-semibold hover:bg-surface-muted">
            Sign out
          </button>
          <Link to="/admin-login" className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand">
            Admin login
          </Link>
        </div>
      </div>
    </div>
  );
}

function TabCard({ active, onClick, label, count, accent }: { active: boolean; onClick: () => void; label: string; count: number; accent: "amber" | "slate" | "green" | "brand" }) {
  const accentCls = {
    amber: "border-amber-300 bg-amber-50 text-amber-800",
    slate: "border-slate-300 bg-slate-50 text-slate-700",
    green: "border-green-300 bg-green-50 text-green-800",
    brand: "border-brand/40 bg-brand/5 text-brand-dark",
  }[accent];
  return (
    <button
      onClick={onClick}
      className={`rounded-xl border-2 p-4 text-left transition ${active ? accentCls : "border-hairline bg-white text-ink-soft hover:border-brand/30"}`}
    >
      <div className="text-xs font-semibold uppercase tracking-wide">{label}</div>
      <div className="mt-1 text-3xl font-extrabold">{count}</div>
    </button>
  );
}

function InfoBlock({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-surface-muted p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-ink-mute">{icon} {title}</div>
      <div className="mt-1 text-ink-soft">{children}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    active:          { label: "Active",          cls: "bg-green-100 text-green-700" },
    payment_review:  { label: "Verify Payment",  cls: "bg-amber-100 text-amber-800" },
    pending_payment: { label: "Pending",         cls: "bg-slate-100 text-slate-700" },
    provisioning:    { label: "Provisioning",    cls: "bg-blue-100 text-blue-700" },
  };
  const s = map[status] ?? { label: status, cls: "bg-slate-100 text-slate-700" };
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${s.cls}`}>{s.label}</span>;
}

// Bootstrap button is exposed on /admin-login route below.
export function _BootstrapProbe() {
  const boot = useServerFn(bootstrapAdmin);
  return <button onClick={() => boot({})}>bootstrap</button>;
}
