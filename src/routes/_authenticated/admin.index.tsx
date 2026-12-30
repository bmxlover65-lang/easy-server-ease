import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import React, { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { adminApproveOrder, adminRejectOrder, adminVerifyPayment, adminCancelOrder, adminListUsers, adminUpdateCredentials, bootstrapAdmin } from "@/lib/orders.functions";
import { AdminShell, ShellButton } from "@/components/admin-shell";
import { getPlan, inr } from "@/lib/plans";
import { WhmHealthBadge, WhmOrderTools } from "@/components/admin-whm";
import { ShulkerHealthBadge, ShulkerOrderTools } from "@/components/admin-shulker";
import {
  CheckCircle2, XCircle, Loader2, ShieldCheck, Server, User, LogOut, RefreshCw,
  Wrench, Users as UsersIcon, ChevronDown, ChevronUp, Key, Globe, Cpu, Copy,
  KeyRound, TrendingUp, Search, Package, Clock,
} from "lucide-react";
import { toast } from "sonner";
import { AdminBillBook } from "@/components/admin-billbook";

export const Route = createFileRoute("/_authenticated/admin/")({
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

type UserRow = {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
  lastSignInAt: string | null;
  stats: { total: number; active: number; pending: number; review: number; revenue: number; last: string | null };
};

type Tab = "review" | "processing" | "pending" | "active" | "cancelled" | "all" | "users";

function AdminConsole() {
  const navigate = useNavigate();
  const approve = useServerFn(adminApproveOrder);
  const reject = useServerFn(adminRejectOrder);
  const verifyPayment = useServerFn(adminVerifyPayment);
  const cancelOrder = useServerFn(adminCancelOrder);
  const updateCreds = useServerFn(adminUpdateCredentials);
  const listUsers = useServerFn(adminListUsers);

  const [email, setEmail] = useState("");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [credByOrder, setCredByOrder] = useState<Record<string, any>>({});
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("review");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    setOrders((data as Order[]) ?? []);
    const { data: creds } = await supabase.from("credentials").select("*");
    const map: Record<string, any> = {};
    (creds ?? []).forEach((c: any) => { map[c.order_id] = c; });
    setCredByOrder(map);
    try {
      const u = await listUsers({});
      setUsers(u.users as UserRow[]);
    } catch (e) { console.error(e); }
  }, [listUsers]);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      setEmail(u.user?.email ?? "");
      if (!u.user) return;
      await load();
    })();
  }, [load]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  }

  async function doReject(id: string) {
    const reason = prompt("Reason for rejecting (optional):") ?? "";
    setBusyId(id);
    try {
      await reject({ data: { orderId: id, reason } });
      await load();
    } catch (e) { alert(e instanceof Error ? e.message : "Failed"); }
    finally { setBusyId(null); }
  }

  async function doVerify(id: string) {
    setBusyId(id);
    try {
      await verifyPayment({ data: { orderId: id } });
      await load();
    } catch (e) { alert(e instanceof Error ? e.message : "Failed"); }
    finally { setBusyId(null); }
  }

  async function doCancel(id: string) {
    const reason = prompt("Cancel this order — reason (optional):");
    if (reason === null) return;
    setBusyId(id);
    try {
      await cancelOrder({ data: { orderId: id, reason } });
      await load();
    } catch (e) { alert(e instanceof Error ? e.message : "Failed"); }
    finally { setBusyId(null); }
  }

  async function doApprove(id: string, credentials?: any) {
    setBusyId(id);
    try {
      await approve({ data: { orderId: id, credentials } });
      setExpanded(null);
      await load();
    } catch (e) { alert(e instanceof Error ? e.message : "Failed"); }
    finally { setBusyId(null); }
  }

  async function doUpdateCreds(id: string, credentials: any) {
    setBusyId(id);
    try {
      await updateCreds({ data: { orderId: id, credentials } });
      setExpanded(null);
      await load();
    } catch (e) { alert(e instanceof Error ? e.message : "Failed"); }
    finally { setBusyId(null); }
  }

  const needle = query.trim().toLowerCase();
  const filtered = (orders ?? [])
    .filter((o) => {
      if (tab === "review") return o.status === "payment_review";
      if (tab === "active") return o.status === "active";
      if (tab === "pending") return o.status === "pending_payment";
      if (tab === "processing") return o.status === "provisioning";
      if (tab === "cancelled") return o.status === "cancelled";
      if (tab === "all") return true;
      return false;
    })
    .filter((o) => {
      if (!needle) return true;
      const plan = getPlan(o.plan_id);
      return [o.id, o.domain ?? "", plan?.name ?? "", o.billing?.email ?? "", o.billing?.fullName ?? "", o.billing?.whatsapp ?? ""]
        .join(" ").toLowerCase().includes(needle);
    });

  const counts = {
    review: (orders ?? []).filter((o) => o.status === "payment_review").length,
    active: (orders ?? []).filter((o) => o.status === "active").length,
    pending: (orders ?? []).filter((o) => o.status === "pending_payment").length,
    processing: (orders ?? []).filter((o) => o.status === "provisioning").length,
    cancelled: (orders ?? []).filter((o) => o.status === "cancelled").length,
    all: (orders ?? []).length,
    users: users?.length ?? 0,
  };
  const revenue = (orders ?? []).filter((o) => o.status === "active").reduce((s, o) => s + (o.amount_inr ?? 0), 0);
  const nowKey = new Date().toISOString().slice(0, 7);
  const monthRevenue = (orders ?? []).filter((o) => o.status === "active" && (o.activated_at ?? o.created_at).slice(0, 7) === nowKey).reduce((s, o) => s + (o.amount_inr ?? 0), 0);

  return (
    <AdminShell
      capability="operations"
      title="Operations"
      subtitle={<>Signed in as {email} · Lifetime revenue {inr(revenue)}</>}
      actions={
        <>
          <WhmHealthBadge />
          <ShulkerHealthBadge />
          <ShellButton onClick={load}>
            <RefreshCw className="size-4" aria-hidden="true" /> Refresh
          </ShellButton>
          <ShellButton variant="solid" onClick={signOut}>
            <LogOut className="size-4" aria-hidden="true" /> Sign out
          </ShellButton>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={<TrendingUp className="size-4" />} label="This month revenue" value={inr(monthRevenue)} sub={`Lifetime ${inr(revenue)} · ${counts.active} active`} accent="green" />
        <Kpi icon={<UsersIcon className="size-4" />} label="Customers" value={String(counts.users)} sub={`${counts.all} orders placed`} accent="violet" />
        <Kpi icon={<Clock className="size-4" />} label="Awaiting action" value={String(counts.review + counts.pending)} sub={`${counts.review} to verify · ${counts.pending} unpaid`} accent="amber" />
        <Kpi icon={<Package className="size-4" />} label="Avg. order value" value={inr(counts.active ? Math.round(revenue / counts.active) : 0)} sub="across active services" accent="brand" />
      </div>

      <AdminBillBook orders={orders ?? []} />

      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="tablist" aria-label="Order buckets" className="flex flex-wrap gap-2">
          <TabPill active={tab === "review"} onClick={() => setTab("review")} label="Verify payment" count={counts.review} accent="amber" />
          <TabPill active={tab === "processing"} onClick={() => setTab("processing")} label="Processing" count={counts.processing} accent="brand" />
          <TabPill active={tab === "pending"} onClick={() => setTab("pending")} label="Pending pay" count={counts.pending} accent="slate" />
          <TabPill active={tab === "active"} onClick={() => setTab("active")} label="Active" count={counts.active} accent="green" />
          <TabPill active={tab === "cancelled"} onClick={() => setTab("cancelled")} label="Cancelled" count={counts.cancelled} accent="slate" />
          <TabPill active={tab === "all"} onClick={() => setTab("all")} label="All orders" count={counts.all} accent="brand" />
          <TabPill active={tab === "users"} onClick={() => setTab("users")} label="Customers" count={counts.users} accent="violet" />
        </div>

        {tab !== "users" && (
          <div className="relative w-full lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-mute" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search order ID, domain, plan or customer…"
              aria-label="Search orders"
              className="min-h-11 w-full rounded-xl border border-hairline bg-white pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:border-brand"
            />
          </div>
        )}
      </div>

      {tab === "users" ? (
        <UsersTab users={users} orders={orders ?? []} />
      ) : (
        <div className="mt-5 space-y-3">
          {orders === null && <div className="text-sm text-ink-mute">Loading…</div>}
          {orders && filtered.length === 0 && (
            <div className="rounded-2xl border border-dashed border-hairline bg-white p-10 text-center text-sm text-ink-mute">
              {needle ? `No orders match “${query}”.` : "No orders in this bucket."}
            </div>
          )}
          {filtered.map((o) => (
            <OrderRow
              key={o.id}
              order={o}
              existingCred={credByOrder[o.id]}
              expanded={expanded === o.id}
              onToggle={() => setExpanded(expanded === o.id ? null : o.id)}
              busy={busyId === o.id}
              onApprove={(creds) => doApprove(o.id, creds)}
              onUpdate={(creds) => doUpdateCreds(o.id, creds)}
              onReject={() => doReject(o.id)}
              onVerify={() => doVerify(o.id)}
              onCancel={() => doCancel(o.id)}
              onReload={load}
            />
          ))}
        </div>
      )}
    </AdminShell>
  );
}

function OrderRow({ order: o, existingCred, expanded, onToggle, busy, onApprove, onUpdate, onReject, onVerify, onCancel, onReload }: {
  order: Order; existingCred?: any; expanded: boolean; onToggle: () => void; busy: boolean;
  onApprove: (c?: any) => void; onUpdate: (c: any) => void; onReject: () => void;
  onVerify: () => void; onCancel: () => void; onReload: () => void;
}) {
  const plan = getPlan(o.plan_id);
  const p = o.billing?.payment ?? {};
  const isVps = plan?.category === "vps";
  const isActive = o.status === "active";
  const canProvision = o.status === "payment_review" || o.status === "pending_payment" || o.status === "provisioning";
  const canVerify = o.status === "payment_review" || o.status === "pending_payment";
  const canCancel = o.status !== "active" && o.status !== "cancelled";

  const existingPort = (() => {
    const m = /:(\d{2,5})\s*$/.exec(existingCred?.login_url ?? "");
    return m ? m[1] : "22";
  })();

  const [creds, setCreds] = useState(() => existingCred ? {
    loginUrl: existingCred.login_url ?? "",
    port: existingPort,
    username: existingCred.username ?? "",
    password: existingCred.password ?? "",
    serverIp: existingCred.server_ip ?? "",
    nameservers: (existingCred.nameservers ?? []).join("\n"),
    controlPanel: existingCred.control_panel ?? (isVps ? "SSH / Virtualizor" : "cPanel"),
    notes: existingCred.notes ?? "",
  } : {
    loginUrl: isVps ? "" : "https://panel.hyperhost.tech:2083",
    port: "22",
    username: isVps ? "root" : `hyper_${Math.random().toString(36).slice(2, 6)}`,
    password: `${rand(4)}-${rand(4)}-${rand(4)}`,
    serverIp: `103.${ri(10, 240)}.${ri(10, 240)}.${ri(10, 240)}`,
    nameservers: "ns1.hyperhost.tech\nns2.hyperhost.tech",
    controlPanel: isVps ? "SSH / Virtualizor" : "cPanel",
    notes: "",
  });

  const payload = () => {
    const { port, ...rest } = creds;
    if (isVps) {
      return {
        ...rest,
        loginUrl: `ssh://${creds.serverIp}:${port || "22"}`,
        controlPanel: "SSH",
        nameservers: [`${creds.serverIp}:${port || "22"}`],
      };
    }
    return { ...rest, nameservers: creds.nameservers.split("\n").map((s: string) => s.trim()).filter(Boolean) };
  };


  return (
    <div className="rounded-2xl border border-hairline bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-ink-mute">#{o.id.slice(0, 8).toUpperCase()}</span>
            <StatusBadge status={o.status} />
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${isVps ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"}`}>{plan?.category}</span>
          </div>
          <div className="mt-1 text-lg font-bold text-brand-dark">{plan?.name}</div>
          <div className="text-xs text-ink-mute">{o.domain} · {new Date(o.created_at).toLocaleString()}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-ink-mute">Amount</div>
          <div className="text-xl font-extrabold text-brand-dark">{inr(o.amount_inr)}</div>
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            {canVerify && (
              <button onClick={onVerify} disabled={busy} className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50">
                {busy ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />} Verify payment
              </button>
            )}
            {canCancel && (
              <button onClick={onCancel} disabled={busy} className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">
                <XCircle className="size-3.5" /> Cancel order
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
        <InfoBlock icon={<User className="size-3.5" />} title="Customer">
          {o.billing?.fullName}<br />{o.billing?.email}<br />WA: {o.billing?.whatsapp}
        </InfoBlock>
        <InfoBlock icon={<Server className="size-3.5" />} title="Service">
          {plan?.category?.toUpperCase()}<br />Cycle: {o.billing?.cycle}<br />Method: {o.billing?.paymentMethod?.toUpperCase()}
        </InfoBlock>
        <InfoBlock icon={<Wrench className="size-3.5" />} title="Payment claim">
          {p.txnRef ? <>Ref: <code className="font-mono">{p.txnRef}</code><br />Via: {p.method?.toUpperCase()}<br />{p.submittedAt && <>At: {new Date(p.submittedAt).toLocaleString()}</>}</> : <span className="text-ink-mute">Not yet submitted</span>}
        </InfoBlock>
      </div>

      {isActive && existingCred && !expanded && (
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-green-200 bg-green-50/50 p-3 text-xs md:grid-cols-4">
          <div><div className="text-[10px] font-bold uppercase text-ink-mute">User</div><div className="font-mono text-brand-dark">{existingCred.username}</div></div>
          <div><div className="text-[10px] font-bold uppercase text-ink-mute">Password</div><div className="font-mono text-brand-dark">{existingCred.password}</div></div>
          <div><div className="text-[10px] font-bold uppercase text-ink-mute">Server IP</div><div className="font-mono text-brand-dark">{existingCred.server_ip}</div></div>
          <div><div className="text-[10px] font-bold uppercase text-ink-mute">Panel</div><div className="text-brand-dark">{existingCred.control_panel}</div></div>
        </div>
      )}

      {(canProvision || isActive) && !isVps && (
        <WhmOrderTools
          orderId={o.id}
          domain={o.domain}
          isActive={isActive}
          isCpanel={/cpanel/i.test(existingCred?.control_panel ?? "cPanel")}
          onDone={onReload}
        />
      )}

      {(canProvision || isActive) && isVps && (
        <ShulkerOrderTools
          orderId={o.id}
          hostname={(o.billing as any)?.vpsConfig?.hostname ?? o.domain ?? null}
          os={(o.billing as any)?.vpsConfig?.os ?? null}
          isActive={isActive}
          hasService={Boolean((o.billing as any)?.shulker?.serviceId)}
          onDone={onReload}
        />
      )}

      {(canProvision || isActive) && (
        <div className="mt-4 border-t border-hairline pt-4">
          <button onClick={onToggle} className="flex w-full items-center justify-between rounded-lg bg-brand/5 px-4 py-2.5 text-sm font-bold text-brand-dark hover:bg-brand/10">
            <span className="inline-flex items-center gap-2">
              <Key className="size-4" /> {canProvision ? "Manual: set credentials & approve" : "Manual: edit credentials (password / IP / panel)"}
            </span>
            {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>

          {expanded && (
            <div className="mt-4 space-y-3 rounded-xl border border-brand/20 bg-brand/5 p-4">
              <div className="text-xs font-bold uppercase tracking-wide text-brand-dark">
                {isVps ? "VPS access details" : "cPanel / hosting details"} — {isActive ? "customer sees this immediately" : "sent to customer on approval"}
              </div>
              {isVps ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Field label="VPS IP" icon={<Cpu className="size-3.5" />} value={creds.serverIp} onChange={(v) => setCreds({ ...creds, serverIp: v })} />
                  <Field label="SSH Port" value={creds.port} onChange={(v) => setCreds({ ...creds, port: v })} />
                  <Field label="Username" value={creds.username} onChange={(v) => setCreds({ ...creds, username: v })} />
                  <Field label="Password" value={creds.password} onChange={(v) => setCreds({ ...creds, password: v })} />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Field label="Login URL" icon={<Globe className="size-3.5" />} value={creds.loginUrl} onChange={(v) => setCreds({ ...creds, loginUrl: v })} />
                  <Field label="Control Panel" value={creds.controlPanel} onChange={(v) => setCreds({ ...creds, controlPanel: v })} />
                  <Field label="Username" value={creds.username} onChange={(v) => setCreds({ ...creds, username: v })} />
                  <Field label="Password" value={creds.password} onChange={(v) => setCreds({ ...creds, password: v })} />
                  <Field label="Server IP" icon={<Cpu className="size-3.5" />} value={creds.serverIp} onChange={(v) => setCreds({ ...creds, serverIp: v })} />
                  <Field label="Nameservers (one per line)" multiline value={creds.nameservers} onChange={(v) => setCreds({ ...creds, nameservers: v })} />
                </div>
              )}

              <Field label="Notes (optional)" multiline value={creds.notes} onChange={(v) => setCreds({ ...creds, notes: v })} />
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                {canProvision && (
                  <button onClick={onReject} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">
                    <XCircle className="size-4" /> Reject
                  </button>
                )}
                <button
                  onClick={() => isActive ? onUpdate(payload()) : onApprove(payload())}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  {isActive ? "Save credential changes" : "Approve & send credentials"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {isActive && (
        <div className="mt-3 text-xs text-green-700">
          ✓ Activated {o.activated_at ? new Date(o.activated_at).toLocaleString() : ""}
          {" · "}
          <Link to="/orders/$orderId" params={{ orderId: o.id }} className="font-bold text-brand hover:underline">Open customer view</Link>
        </div>
      )}
    </div>
  );
}

/** Customer list: every row opens that one customer's own page — nothing else is shown there. */
function UsersTab({ users, orders }: { users: UserRow[] | null; orders: Order[] }) {
  const [q, setQ] = useState("");

  if (!users) return <div className="mt-6 text-sm text-ink-mute">Loading users…</div>;
  if (users.length === 0) return <div className="mt-6 text-sm text-ink-mute">No users yet.</div>;

  const needle = q.trim().toLowerCase();
  const sorted = [...users]
    .filter((u) => !needle || u.email.toLowerCase().includes(needle) || u.fullName.toLowerCase().includes(needle) || u.id.includes(needle))
    .sort((a, b) => (b.stats.total - a.stats.total) || (a.email.localeCompare(b.email)));

  return (
    <div className="mt-6 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-mute" aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search customers"
            placeholder="Search customers by name, email or user ID…"
            className="min-h-11 w-full rounded-xl border border-hairline bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand"
          />
        </div>
        <Link to="/admin/customers" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-hairline bg-white px-3 text-sm font-semibold text-ink-soft hover:bg-surface-muted">
          <UsersIcon className="size-4" aria-hidden="true" /> Customers page
        </Link>
      </div>

      <div className="scroll-x-hint overflow-x-auto rounded-2xl border border-hairline bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-surface-muted text-xs uppercase tracking-wide text-ink-mute">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Orders</th>
              <th className="px-4 py-3">Revenue</th>
              <th className="px-4 py-3">Last activity</th>
              <th className="px-4 py-3 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {sorted.map((u) => {
              const uOrders = orders.filter((o) => o.user_id === u.id);
              return (
                <tr key={u.id} className="hover:bg-surface-muted/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-brand-dark">{u.fullName || u.email.split("@")[0]}</div>
                    <div className="text-xs text-ink-mute">{u.email}</div>
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-ink-mute">
                      <code className="rounded bg-surface-muted px-1 py-0.5 font-mono">{u.id.slice(0, 8)}</code>
                      <button onClick={() => { navigator.clipboard.writeText(u.id); toast.success("User ID copied"); }} aria-label="Copy user ID" className="rounded p-0.5 hover:bg-brand/10"><Copy className="size-3" /></button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div><b>{uOrders.length || u.stats.total}</b> total</div>
                    <div className="text-green-700">{u.stats.active} active</div>
                    {u.stats.review > 0 && <div className="text-amber-700">{u.stats.review} pending review</div>}
                    {u.stats.pending > 0 && <div className="text-slate-600">{u.stats.pending} unpaid</div>}
                  </td>
                  <td className="px-4 py-3 font-bold text-brand-dark">{inr(u.stats.revenue)}</td>
                  <td className="px-4 py-3 text-xs text-ink-mute">
                    {u.lastSignInAt ? new Date(u.lastSignInAt).toLocaleDateString() : "Never signed in"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <Link
                        to="/admin/customers/$userId"
                        params={{ userId: u.id }}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand-dark px-3 text-xs font-bold text-white hover:bg-brand"
                      >
                        <KeyRound className="size-3" aria-hidden="true" /> Open customer
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}


function Field({ label, icon, value, onChange, multiline }: { label: string; icon?: React.ReactNode; value: string; onChange: (v: string) => void; multiline?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-ink-mute">{icon} {label}</span>
      {multiline ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2} className="w-full rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-xs focus:border-brand focus:outline-none" />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-xs focus:border-brand focus:outline-none" />
      )}
    </label>
  );
}

function TabPill({ active, onClick, label, count, accent }: { active: boolean; onClick: () => void; label: string; count: number; accent: "amber" | "slate" | "green" | "brand" | "violet" }) {
  const accentCls = {
    amber: "border-amber-300 bg-amber-50 text-amber-900",
    slate: "border-slate-300 bg-slate-50 text-slate-800",
    green: "border-green-300 bg-green-50 text-green-900",
    brand: "border-brand/40 bg-brand/5 text-brand-dark",
    violet: "border-violet-300 bg-violet-50 text-violet-900",
  }[accent];
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
        active ? accentCls : "border-hairline bg-white text-ink-soft hover:border-brand/30"
      }`}
    >
      {label}
      <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${active ? "bg-white/70" : "bg-surface-muted"}`}>{count}</span>
    </button>
  );
}

function Kpi({ icon, label, value, sub, accent }: { icon: React.ReactNode; label: string; value: string; sub: string; accent: "green" | "violet" | "amber" | "brand" }) {
  const cls = {
    green: "from-emerald-500/10 to-emerald-500/0 text-emerald-700",
    violet: "from-violet-500/10 to-violet-500/0 text-violet-700",
    amber: "from-amber-500/10 to-amber-500/0 text-amber-700",
    brand: "from-brand/10 to-brand/0 text-brand-dark",
  }[accent];
  return (
    <div className={`rounded-2xl border border-hairline bg-gradient-to-br ${cls} bg-white p-4`}>
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">{icon}{label}</div>
      <div className="mt-1.5 text-2xl font-extrabold text-brand-dark">{value}</div>
      <div className="mt-0.5 text-[11px] text-ink-mute">{sub}</div>
    </div>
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
    active: { label: "Active", cls: "bg-green-100 text-green-700" },
    payment_review: { label: "Verify Payment", cls: "bg-amber-100 text-amber-800" },
    pending_payment: { label: "Pending", cls: "bg-slate-100 text-slate-700" },
    provisioning: { label: "Processing", cls: "bg-blue-100 text-blue-700" },
    cancelled: { label: "Cancelled", cls: "bg-red-100 text-red-700" },
  };
  const s = map[status] ?? { label: status, cls: "bg-slate-100 text-slate-700" };
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${s.cls}`}>{s.label}</span>;
}

function rand(n: number) { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
function ri(min: number, max: number) { return Math.floor(Math.random() * (max - min) + min); }

export function _BootstrapProbe() {
  const boot = useServerFn(bootstrapAdmin);
  return <button onClick={() => boot({})}>bootstrap</button>;
}
