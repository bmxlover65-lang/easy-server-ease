import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import React, { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { adminApproveOrder, adminRejectOrder, adminListUsers, adminUpdateCredentials, bootstrapAdmin } from "@/lib/orders.functions";
import { AdminShell, ShellButton } from "@/components/admin-shell";
import { getPlan, inr } from "@/lib/plans";
import { WhmHealthBadge, WhmOrderTools } from "@/components/admin-whm";
import {
  CheckCircle2, XCircle, Loader2, ShieldCheck, Server, User, LogOut, RefreshCw,
  Wrench, Users as UsersIcon, ChevronDown, ChevronUp, Key, Globe, Cpu, Copy,
  KeyRound, Mail, Sparkles, Eye, EyeOff, TrendingUp, Search, Package, Clock,
} from "lucide-react";
import { adminResetUserPassword, adminUpdateUserEmail } from "@/lib/admin.functions";
import { toast } from "sonner";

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

type UserRow = {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
  lastSignInAt: string | null;
  stats: { total: number; active: number; pending: number; review: number; revenue: number; last: string | null };
};

type Tab = "review" | "pending" | "active" | "all" | "users";

function AdminConsole() {
  const navigate = useNavigate();
  const approve = useServerFn(adminApproveOrder);
  const reject = useServerFn(adminRejectOrder);
  const updateCreds = useServerFn(adminUpdateCredentials);
  const listUsers = useServerFn(adminListUsers);

  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [credByOrder, setCredByOrder] = useState<Record<string, any>>({});
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("review");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);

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
      if (!u.user) { setIsAdmin(false); return; }
      const { data: ok } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      setIsAdmin(!!ok);
      if (ok) await load();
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

  if (isAdmin === null) return <div className="min-h-screen bg-background"><SiteNav /><div className="p-20 text-center text-ink-mute">Checking access…</div></div>;
  if (!isAdmin) return <NotAdmin email={email} onOut={signOut} />;

  const filtered = (orders ?? []).filter((o) => {
    if (tab === "review") return o.status === "payment_review";
    if (tab === "active") return o.status === "active";
    if (tab === "pending") return o.status === "pending_payment";
    if (tab === "all") return true;
    return false;
  });
  const counts = {
    review: (orders ?? []).filter((o) => o.status === "payment_review").length,
    active: (orders ?? []).filter((o) => o.status === "active").length,
    pending: (orders ?? []).filter((o) => o.status === "pending_payment").length,
    all: (orders ?? []).length,
    users: users?.length ?? 0,
  };
  const revenue = (orders ?? []).filter((o) => o.status === "active").reduce((s, o) => s + (o.amount_inr ?? 0), 0);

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
            <p className="mt-1 text-sm text-ink-mute">Signed in as <strong>{email}</strong> · Total revenue <strong>{inr(revenue)}</strong></p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin/plans" className="inline-flex items-center gap-1 rounded-lg border border-brand/40 bg-brand/5 px-3 py-2 text-sm font-semibold text-brand-dark hover:bg-brand/10">
              📦 Plan Catalog
            </Link>
            <Link to="/admin/settings" className="inline-flex items-center gap-1 rounded-lg border border-brand/40 bg-brand/5 px-3 py-2 text-sm font-semibold text-brand-dark hover:bg-brand/10">
              💳 Gateway
            </Link>
            <Link to="/insights" className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              Insights
            </Link>
            <Link to="/plan-rules" className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              Plan Rules
            </Link>
            <Link to="/wa-templates" className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              WhatsApp
            </Link>
            <WhmHealthBadge />
            <button onClick={load} className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              <RefreshCw className="size-4" /> Refresh
            </button>
            <button onClick={signOut} className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              <LogOut className="size-4" /> Sign out
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi icon={<TrendingUp className="size-4" />} label="Lifetime revenue" value={inr(revenue)} sub={`${counts.active} active services`} accent="green" />
          <Kpi icon={<UsersIcon className="size-4" />} label="Customers" value={String(counts.users)} sub={`${counts.all} orders placed`} accent="violet" />
          <Kpi icon={<Clock className="size-4" />} label="Awaiting action" value={String(counts.review + counts.pending)} sub={`${counts.review} to verify · ${counts.pending} unpaid`} accent="amber" />
          <Kpi icon={<Package className="size-4" />} label="Avg. order value" value={inr(counts.active ? Math.round(revenue / counts.active) : 0)} sub="across active services" accent="brand" />
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-5">
          <TabCard active={tab === "review"} onClick={() => setTab("review")} label="Verify Payment" count={counts.review} accent="amber" />
          <TabCard active={tab === "pending"} onClick={() => setTab("pending")} label="Pending Pay" count={counts.pending} accent="slate" />
          <TabCard active={tab === "active"} onClick={() => setTab("active")} label="Active" count={counts.active} accent="green" />
          <TabCard active={tab === "all"} onClick={() => setTab("all")} label="All Orders" count={counts.all} accent="brand" />
          <TabCard active={tab === "users"} onClick={() => setTab("users")} label="Users" count={counts.users} accent="violet" />
        </div>

        {tab === "users" ? (
          <UsersTab users={users} orders={orders ?? []} expandedUser={expandedUser} setExpandedUser={setExpandedUser} />
        ) : (
          <div className="mt-6 space-y-3">
            {orders === null && <div className="text-sm text-ink-mute">Loading…</div>}
            {orders && filtered.length === 0 && (
              <div className="rounded-xl border border-dashed border-hairline bg-white p-10 text-center text-sm text-ink-mute">
                No orders in this bucket.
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
                onReload={load}
              />
            ))}
          </div>
        )}
      </section>
      <SiteFooter />
    </div>
  );
}

function OrderRow({ order: o, existingCred, expanded, onToggle, busy, onApprove, onUpdate, onReject, onReload }: {
  order: Order; existingCred?: any; expanded: boolean; onToggle: () => void; busy: boolean;
  onApprove: (c?: any) => void; onUpdate: (c: any) => void; onReject: () => void; onReload: () => void;
}) {
  const plan = getPlan(o.plan_id);
  const p = o.billing?.payment ?? {};
  const isVps = plan?.category === "vps";
  const isActive = o.status === "active";
  const canProvision = o.status === "payment_review" || o.status === "pending_payment";

  const [creds, setCreds] = useState(() => existingCred ? {
    loginUrl: existingCred.login_url ?? "",
    username: existingCred.username ?? "",
    password: existingCred.password ?? "",
    serverIp: existingCred.server_ip ?? "",
    nameservers: (existingCred.nameservers ?? []).join("\n"),
    controlPanel: existingCred.control_panel ?? (isVps ? "SSH / Virtualizor" : "cPanel"),
    notes: existingCred.notes ?? "",
  } : {
    loginUrl: isVps ? "https://SERVER-IP:22" : "https://panel.hyperhost.tech:2083",
    username: isVps ? "root" : `hyper_${Math.random().toString(36).slice(2, 6)}`,
    password: `${rand(4)}-${rand(4)}-${rand(4)}`,
    serverIp: `103.${ri(10, 240)}.${ri(10, 240)}.${ri(10, 240)}`,
    nameservers: "ns1.hyperhost.tech\nns2.hyperhost.tech",
    controlPanel: isVps ? "SSH / Virtualizor" : "cPanel",
    notes: "",
  });

  const payload = () => ({ ...creds, nameservers: creds.nameservers.split("\n").map((s: string) => s.trim()).filter(Boolean) });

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
        </div>
      </div>

      <div className="mt-4 grid gap-3 text-xs md:grid-cols-3">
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
        <div className="mt-4 grid gap-3 rounded-xl border border-green-200 bg-green-50/50 p-3 text-xs md:grid-cols-4">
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
                {isActive ? "Edit live credentials — customer sees this immediately" : "Provision details (sent to customer on approval)"}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Login URL" icon={<Globe className="size-3.5" />} value={creds.loginUrl} onChange={(v) => setCreds({ ...creds, loginUrl: v })} />
                <Field label="Control Panel" value={creds.controlPanel} onChange={(v) => setCreds({ ...creds, controlPanel: v })} />
                <Field label="Username" value={creds.username} onChange={(v) => setCreds({ ...creds, username: v })} />
                <Field label="Password" value={creds.password} onChange={(v) => setCreds({ ...creds, password: v })} />
                <Field label="Server IP" icon={<Cpu className="size-3.5" />} value={creds.serverIp} onChange={(v) => setCreds({ ...creds, serverIp: v })} />
                <Field label="Nameservers (one per line)" multiline value={creds.nameservers} onChange={(v) => setCreds({ ...creds, nameservers: v })} />
              </div>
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


function UsersTab({ users, orders, expandedUser, setExpandedUser }: {
  users: UserRow[] | null; orders: Order[];
  expandedUser: string | null; setExpandedUser: (id: string | null) => void;
}) {
  const [q, setQ] = useState("");
  const [accessUser, setAccessUser] = useState<string | null>(null);

  if (!users) return <div className="mt-6 text-sm text-ink-mute">Loading users…</div>;
  if (users.length === 0) return <div className="mt-6 text-sm text-ink-mute">No users yet.</div>;

  const needle = q.trim().toLowerCase();
  const sorted = [...users]
    .filter((u) => !needle || u.email.toLowerCase().includes(needle) || u.fullName.toLowerCase().includes(needle) || u.id.includes(needle))
    .sort((a, b) => (b.stats.total - a.stats.total) || (a.email.localeCompare(b.email)));

  return (
    <div className="mt-6 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-mute" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search customers by name, email or user ID…"
            className="w-full rounded-xl border border-hairline bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand"
          />
        </div>
        <span className="rounded-lg bg-surface-muted px-3 py-2 text-xs font-bold text-ink-mute">
          {sorted.length} of {users.length} customers
        </span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-hairline bg-white">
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
              const open = expandedUser === u.id;
              const access = accessUser === u.id;
              return (
                <React.Fragment key={u.id}>
                  <tr className="hover:bg-surface-muted/50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-brand-dark">{u.fullName || u.email.split("@")[0]}</div>
                      <div className="text-xs text-ink-mute">{u.email}</div>
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-ink-mute">
                        <code className="rounded bg-surface-muted px-1 py-0.5 font-mono">{u.id.slice(0, 8)}</code>
                        <button onClick={() => { navigator.clipboard.writeText(u.id); toast.success("User ID copied"); }} className="rounded p-0.5 hover:bg-brand/10"><Copy className="size-3" /></button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div><b>{u.stats.total}</b> total</div>
                      <div className="text-green-700">{u.stats.active} active</div>
                      {u.stats.review > 0 && <div className="text-amber-700">{u.stats.review} pending review</div>}
                      {u.stats.pending > 0 && <div className="text-slate-600">{u.stats.pending} unpaid</div>}
                    </td>
                    <td className="px-4 py-3 font-bold text-brand-dark">{inr(u.stats.revenue)}</td>
                    <td className="px-4 py-3 text-xs text-ink-mute">
                      {u.lastSignInAt ? new Date(u.lastSignInAt).toLocaleDateString() : "Never signed in"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          onClick={() => setAccessUser(access ? null : u.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold ${access ? "border-brand bg-brand text-white" : "border-brand/40 bg-brand/5 text-brand-dark hover:bg-brand/10"}`}
                        >
                          <KeyRound className="size-3" /> Login access
                        </button>
                        {uOrders.length > 0 && (
                          <button onClick={() => setExpandedUser(open ? null : u.id)} className="inline-flex items-center gap-1 rounded-lg border border-hairline px-2 py-1 text-xs font-semibold hover:bg-surface-muted">
                            {open ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />} Orders
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>

                  {access && (
                    <tr className="bg-brand/5">
                      <td colSpan={5} className="px-4 py-4">
                        <UserAccessPanel user={u} />
                      </td>
                    </tr>
                  )}

                  {open && uOrders.map((o) => {
                    const plan = getPlan(o.plan_id);
                    return (
                      <tr key={o.id} className="bg-surface-muted/40">
                        <td colSpan={5} className="px-4 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                              <StatusBadge status={o.status} /> <span className="ml-2 font-mono">#{o.id.slice(0, 8).toUpperCase()}</span>
                              <span className="ml-2 font-semibold text-brand-dark">{plan?.name}</span>
                              <span className="ml-2 text-ink-mute">{o.domain}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-brand-dark">{inr(o.amount_inr)}</span>
                              <Link to="/orders/$orderId" params={{ orderId: o.id }} className="rounded-lg bg-brand-dark px-3 py-1 font-bold text-white hover:bg-brand">Open</Link>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Admin-only controls for a customer's sign-in account: password reset and email change. */
function UserAccessPanel({ user }: { user: UserRow }) {
  const resetPw = useServerFn(adminResetUserPassword);
  const changeEmail = useServerFn(adminUpdateUserEmail);

  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [issued, setIssued] = useState<string | null>(null);
  const [email, setEmail] = useState(user.email);
  const [busy, setBusy] = useState<"pw" | "email" | null>(null);

  async function submitPassword(generate: boolean) {
    if (!generate && pw.trim().length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setBusy("pw");
    try {
      const r = await resetPw({ data: { userId: user.id, password: generate ? "" : pw.trim() } });
      setIssued(r.password);
      setPw("");
      setShow(true);
      toast.success("New login password set");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not reset the password");
    } finally { setBusy(null); }
  }

  async function submitEmail() {
    if (email.trim() === user.email) { toast.info("That is already the sign-in email"); return; }
    setBusy("email");
    try {
      await changeEmail({ data: { userId: user.id, email: email.trim() } });
      toast.success("Sign-in email updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the email");
    } finally { setBusy(null); }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-xl border border-hairline bg-white p-4">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand">
          <KeyRound className="size-3.5" /> Reset login password
        </div>
        <p className="mt-1 text-xs text-ink-mute">Sets a new dashboard sign-in password for <strong>{user.email}</strong> immediately. Share it with the customer over WhatsApp or email.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1">
            <input
              type={show ? "text" : "password"}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="w-full rounded-lg border border-hairline bg-white py-2 pl-3 pr-9 font-mono text-xs outline-none focus:border-brand"
            />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-mute hover:text-brand">
              {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          </div>
          <button onClick={() => submitPassword(false)} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-3 py-2 text-xs font-bold text-white hover:bg-brand disabled:opacity-50">
            {busy === "pw" ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />} Set password
          </button>
          <button onClick={() => submitPassword(true)} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg border border-brand/40 bg-brand/5 px-3 py-2 text-xs font-bold text-brand-dark hover:bg-brand/10 disabled:opacity-50">
            <Sparkles className="size-3.5" /> Generate
          </button>
        </div>

        {issued && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase text-green-800">New password — copy it now</div>
              <code className="block truncate font-mono text-sm font-bold text-green-900">{issued}</code>
            </div>
            <button onClick={() => { navigator.clipboard.writeText(issued); toast.success("Password copied"); }} className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-green-700">
              <Copy className="size-3" /> Copy
            </button>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-hairline bg-white p-4">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand">
          <Mail className="size-3.5" /> Sign-in email
        </div>
        <p className="mt-1 text-xs text-ink-mute">Change the email this customer signs in with. It stays confirmed, so login keeps working right away.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-w-[200px] flex-1 rounded-lg border border-hairline bg-white px-3 py-2 text-xs outline-none focus:border-brand"
          />
          <button onClick={submitEmail} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-3 py-2 text-xs font-bold text-white hover:bg-brand disabled:opacity-50">
            {busy === "email" ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />} Save email
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-ink-mute">
          <div><span className="font-bold text-brand-dark">Joined</span><br />{new Date(user.createdAt).toLocaleDateString()}</div>
          <div><span className="font-bold text-brand-dark">Last sign-in</span><br />{user.lastSignInAt ? new Date(user.lastSignInAt).toLocaleString() : "Never"}</div>
        </div>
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

function NotAdmin({ email, onOut }: { email: string; onOut: () => void }) {
  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <div className="mx-auto max-w-md px-6 py-20 text-center">
        <ShieldCheck className="mx-auto size-12 text-brand/30" />
        <h1 className="mt-4 text-2xl font-extrabold text-brand-dark">Admin access required</h1>
        <p className="mt-2 text-sm text-ink-mute">You're signed in as <strong>{email || "guest"}</strong>. This account does not have admin privileges.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button onClick={onOut} className="rounded-lg border border-hairline bg-white px-4 py-2 text-sm font-semibold hover:bg-surface-muted">Sign out</button>
          <Link to="/auth" className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand">Sign in</Link>
        </div>
      </div>
    </div>
  );
}

function TabCard({ active, onClick, label, count, accent }: { active: boolean; onClick: () => void; label: string; count: number; accent: "amber" | "slate" | "green" | "brand" | "violet" }) {
  const accentCls = {
    amber: "border-amber-300 bg-amber-50 text-amber-800",
    slate: "border-slate-300 bg-slate-50 text-slate-700",
    green: "border-green-300 bg-green-50 text-green-800",
    brand: "border-brand/40 bg-brand/5 text-brand-dark",
    violet: "border-violet-300 bg-violet-50 text-violet-800",
  }[accent];
  return (
    <button onClick={onClick} className={`rounded-xl border-2 p-4 text-left transition ${active ? accentCls : "border-hairline bg-white text-ink-soft hover:border-brand/30"}`}>
      <div className="text-xs font-semibold uppercase tracking-wide">{label}</div>
      <div className="mt-1 text-3xl font-extrabold">{count}</div>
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
    provisioning: { label: "Provisioning", cls: "bg-blue-100 text-blue-700" },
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
