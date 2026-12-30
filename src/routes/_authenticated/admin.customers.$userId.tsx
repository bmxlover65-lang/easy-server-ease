import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { adminListUsers } from "@/lib/orders.functions";
import { AdminShell, ShellButton } from "@/components/admin-shell";
import { UserAccessPanel, type AdminUserRow } from "@/components/admin-user-access";
import { StaffRolesPanel } from "@/components/admin-staff-roles";
import { useAdminAccess } from "@/lib/use-admin-access";
import { getPlan, inr } from "@/lib/plans";
import {
  ArrowLeft, RefreshCw, Copy, Server, Globe, KeyRound, ExternalLink, Wallet, Package, Clock,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/customers/$userId")({
  head: () => ({
    meta: [
      { title: "Customer profile — HyperHost Admin" },
      { name: "description", content: "One customer at a time: their orders, services, credentials and login access." },
      { property: "og:title", content: "Customer profile — HyperHost Admin" },
      { property: "og:description", content: "One customer at a time: their orders, services, credentials and login access." },
    ],
  }),
  component: CustomerDetail,
});

type Order = {
  id: string; user_id: string; plan_id: string; status: string; amount_inr: number;
  billing: any; domain: string | null; created_at: string; activated_at: string | null;
};

function CustomerDetail() {
  const { userId } = Route.useParams();
  const access = useAdminAccess();
  const listUsers = useServerFn(adminListUsers);
  const [user, setUser] = useState<AdminUserRow | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [creds, setCreds] = useState<Record<string, any>>({});
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setErr("");
    try {
      const r = await listUsers({});
      const found = (r.users as AdminUserRow[]).find((u) => u.id === userId) ?? null;
      setUser(found);
      if (!found) setErr("This customer no longer exists.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load this customer");
    }
    // Only this customer's orders — never anyone else's.
    const { data } = await supabase.from("orders").select("*").eq("user_id", userId).order("created_at", { ascending: false });
    const list = (data as Order[]) ?? [];
    setOrders(list);
    if (list.length) {
      const { data: c } = await supabase.from("credentials").select("*").in("order_id", list.map((o) => o.id));
      const map: Record<string, any> = {};
      (c ?? []).forEach((row: any) => { map[row.order_id] = row; });
      setCreds(map);
    } else setCreds({});
  }, [listUsers, userId]);

  useEffect(() => { void load(); }, [load]);

  const revenue = (orders ?? []).filter((o) => o.status === "active").reduce((s, o) => s + (o.amount_inr ?? 0), 0);

  return (
    <AdminShell
      capability="customers"
      title={user ? (user.fullName || user.email) : "Customer"}
      subtitle={user ? <>{user.email} · <code className="font-mono">{user.id.slice(0, 8)}</code></> : "Loading…"}
      actions={
        <>
          <Link to="/admin/customers" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-hairline bg-white px-3 text-sm font-semibold text-ink-soft hover:bg-surface-muted">
            <ArrowLeft className="size-4" aria-hidden="true" /> All customers
          </Link>
          <ShellButton onClick={load}><RefreshCw className="size-4" aria-hidden="true" /> Refresh</ShellButton>
        </>
      }
    >
      {err && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{err}</p>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Mini icon={<Package className="size-4" />} label="Orders" value={String(orders?.length ?? 0)} />
        <Mini icon={<Server className="size-4" />} label="Active services" value={String((orders ?? []).filter((o) => o.status === "active").length)} />
        <Mini icon={<Wallet className="size-4" />} label="Revenue" value={inr(revenue)} />
        <Mini icon={<Clock className="size-4" />} label="Last sign-in" value={user?.lastSignInAt ? new Date(user.lastSignInAt).toLocaleDateString() : "Never"} />
      </div>

      {access.can("accounts") && (
        <>
          <h2 className="mt-8 text-sm font-extrabold uppercase tracking-wide text-brand">Login access</h2>
          <div className="mt-3">
            {user ? <UserAccessPanel user={user} /> : <div className="rounded-xl border border-hairline bg-white p-6 text-sm text-ink-mute">Loading account…</div>}
          </div>
        </>
      )}

      {user && (
        <div className="mt-6">
          <StaffRolesPanel userId={user.id} email={user.email} />
        </div>
      )}

      <h2 className="mt-8 text-sm font-extrabold uppercase tracking-wide text-brand">Services & orders</h2>
      {orders === null && <p className="mt-3 text-sm text-ink-mute">Loading orders…</p>}
      {orders && orders.length === 0 && (
        <div className="mt-3 rounded-2xl border border-dashed border-hairline bg-white p-10 text-center text-sm text-ink-mute">
          This customer has not placed any order yet.
        </div>
      )}

      <div className="mt-3 space-y-3">
        {(orders ?? []).map((o) => {
          const plan = getPlan(o.plan_id);
          const c = creds[o.id];
          return (
            <div key={o.id} className="rounded-2xl border border-hairline bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={o.status} />
                    <code className="font-mono text-xs text-ink-mute">#{o.id.slice(0, 8).toUpperCase()}</code>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-brand-dark">{plan?.name ?? o.plan_id}</p>
                  <p className="text-xs text-ink-mute">{o.domain || "No domain set"} · {new Date(o.created_at).toLocaleString()}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-brand-dark">{inr(o.amount_inr)}</span>
                  <Link to="/orders/$orderId" params={{ orderId: o.id }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-hairline px-3 text-xs font-bold text-ink-soft hover:bg-surface-muted">
                    Order <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Link>
                  <Link to="/services/$orderId" params={{ orderId: o.id }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand-dark px-3 text-xs font-bold text-white hover:bg-brand">
                    Manage service
                  </Link>
                </div>
              </div>

              {c && !access.can("credentials") ? (
                <p className="mt-3 rounded-lg bg-surface-muted p-3 text-xs text-ink-mute">
                  Credentials are hidden — your role doesn't include credential access.
                </p>
              ) : c ? (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  <CredCell icon={<ExternalLink className="size-3" />} label="Login URL" value={c.login_url ?? ""} />
                  <CredCell icon={<KeyRound className="size-3" />} label="Username" value={c.username ?? ""} />
                  <CredCell icon={<KeyRound className="size-3" />} label="Password" value={c.password ?? ""} />
                  <CredCell icon={<Server className="size-3" />} label="Server IP" value={c.server_ip ?? ""} />
                  <CredCell icon={<Globe className="size-3" />} label="Nameservers" value={(c.nameservers ?? []).join(", ")} />
                </div>
              ) : (
                <p className="mt-3 rounded-lg bg-surface-muted p-3 text-xs text-ink-mute">
                  No credentials issued yet — approve the payment in Operations to provision this order.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </AdminShell>
  );
}

function Mini({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-hairline bg-white p-4">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-mute">{icon}{label}</div>
      <div className="mt-1 truncate text-xl font-extrabold text-brand-dark">{value}</div>
    </div>
  );
}

function CredCell({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-muted p-2.5">
      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-ink-mute">{icon} {label}</div>
      <div className="mt-1 flex items-center gap-1">
        <code className="min-w-0 flex-1 truncate font-mono text-xs text-brand-dark">{value || "—"}</code>
        {value && (
          <button
            onClick={() => { navigator.clipboard.writeText(value); toast.success(`${label} copied`); }}
            aria-label={`Copy ${label}`}
            className="max-md:inline-grid max-md:size-10 max-md:shrink-0 max-md:place-items-center rounded p-1 text-ink-mute hover:bg-white"
          >
            <Copy className="size-3" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    active: { label: "Active", cls: "bg-green-100 text-green-700" },
    payment_review: { label: "Verify payment", cls: "bg-amber-100 text-amber-800" },
    pending_payment: { label: "Pending", cls: "bg-slate-100 text-slate-700" },
    provisioning: { label: "Provisioning", cls: "bg-blue-100 text-blue-700" },
  };
  const s = map[status] ?? { label: status, cls: "bg-slate-100 text-slate-700" };
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${s.cls}`}>{s.label}</span>;
}
