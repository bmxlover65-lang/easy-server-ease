import { createFileRoute, Link, useSearch, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { probeService, probePorts, type PortResult } from "@/lib/status.functions";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { supabase } from "@/integrations/supabase/client";
import { getPlan, inr } from "@/lib/plans";
import { servicePeriod, canShowCredentials } from "@/lib/expiry";
import { useCopy } from "@/lib/use-copy";
import {
  ArrowLeft, Search, Filter, Cpu, HardDrive, Server, Globe, Copy, Check,
  ExternalLink, Eye, EyeOff, ShieldCheck, Activity, Clock, KeyRound,
  Network, Gauge, Plus, RefreshCw, Info, PauseCircle, XCircle, CheckCircle2,
  CalendarClock, FileText, ChevronDown, CreditCard, Lock, RotateCw, Radar,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/services")({
  validateSearch: (s: Record<string, unknown>): { order?: string } =>
    typeof s.order === "string" ? { order: s.order } : {},

  head: () => ({
    meta: [
      { title: "Client Panel — HyperHost" },
      { name: "description", content: "Manage every HyperHost VPS and hosting service you own — credentials, IPs, nameservers, and live status in one place." },
    ],
  }),
  component: ClientPanel,
});


type Order = {
  id: string; plan_id: string; status: string; amount_inr: number;
  billing: any; domain: string | null; created_at: string; activated_at: string | null;
};
type Cred = {
  order_id: string; login_url: string; username: string; password: string;
  server_ip: string | null; nameservers: string[]; control_panel: string | null;
};

function ClientPanel() {
  const search = useSearch({ from: "/_authenticated/services" });
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [creds, setCreds] = useState<Record<string, Cred>>({});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "vps" | "shared" | "cloud">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "pending" | "suspended" | "expired">("all");
  // Only the clicked service is shown — selection lives in the URL (?order=).
  const selectedId = search.order ?? null;
  const openService = (id: string) => navigate({ to: "/services", search: { order: id } });
  const closeService = () => navigate({ to: "/services", search: {} });

  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = async (silent = false) => {
    if (!silent) setRefreshing(true);
    const { data: os } = await supabase
      .from("orders")
      .select("id, plan_id, status, amount_inr, billing, domain, created_at, activated_at")
      .order("created_at", { ascending: false });
    const list = (os as Order[]) ?? [];
    setOrders(list);
    // Only services whose paid period is still running may expose credentials.
    const activeIds = list.filter((o) => canShowCredentials(o)).map((o) => o.id);
    if (activeIds.length) {
      const { data: cs } = await supabase
        .from("credentials")
        .select("order_id, login_url, username, password, server_ip, nameservers, control_panel")
        .in("order_id", activeIds);
      const map: Record<string, Cred> = {};
      ((cs as Cred[]) ?? []).forEach((c) => { map[c.order_id] = c; });
      setCreds(map);
    } else {
      setCreds({});
    }
    setLastUpdated(new Date());
    setRefreshing(false);
    return list;
  };

  useEffect(() => {
    load(true);
    const t = setInterval(() => { load(true); }, 30000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.order]);


  const matchStatus = (s: string) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "active") return s === "active";
    if (statusFilter === "pending") return s === "pending_payment" || s === "payment_review" || s === "provisioning";
    if (statusFilter === "suspended") return s === "suspended";
    if (statusFilter === "expired") return s === "expired" || s === "cancelled";
    return true;
  };

  const visible = useMemo(() => {
    if (!orders) return [];
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      const plan = getPlan(o.plan_id);
      if (filter !== "all" && plan?.category !== filter) return false;
      if (!matchStatus(servicePeriod(o).effectiveStatus)) return false;
      if (!q) return true;

      return (
        o.id.toLowerCase().includes(q) ||
        (o.domain ?? "").toLowerCase().includes(q) ||
        (plan?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [orders, query, filter, statusFilter]);

  const selected = orders?.find((o) => o.id === selectedId) ?? null;
  const selectedCred = selected ? creds[selected.id] : null;

  return (
    <div className="min-h-screen bg-surface">
      <SiteNav />

      {/* Header */}
      <div className="border-b border-hairline bg-white">
        <div className="w-full px-4 py-5 sm:px-6 sm:py-6 lg:px-10 xl:px-12">
          <Link to="/dashboard" className="inline-flex items-center gap-1 text-xs font-semibold text-ink-mute hover:text-brand max-md:min-h-11">
            <ArrowLeft className="size-3.5" /> Back to dashboard
          </Link>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:flex sm:flex-wrap sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <div className="eyebrow">Client Panel</div>
              <h1 className="mt-1 truncate text-2xl font-extrabold text-brand-dark sm:text-4xl">My Services</h1>
              <p className="mt-1 text-xs text-ink-mute sm:text-sm">
                Every hosting and VPS you own — access credentials, IPs, nameservers and server health in one clean panel.
              </p>
              {lastUpdated && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-mute">
                  <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                  Live · updated {lastUpdated.toLocaleTimeString()}
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => load(false)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-2 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand disabled:opacity-60"
                title="Refresh now"
              >
                <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <Link to="/hosting" className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark px-3 py-2 text-xs font-bold text-white hover:bg-brand sm:px-4">
                <Plus className="size-3.5" /> <span className="hidden sm:inline">New service</span><span className="sm:hidden">New</span>
              </Link>
            </div>
          </div>
        </div>
      </div>


      <section className="w-full px-6 py-6 lg:px-10 xl:px-12">
        <div className="grid grid-cols-1 gap-6">
          {/* SERVICES LIST — hidden once a single service is opened */}
          {!selected && (
          <aside className="space-y-3">

            <div className="rounded-2xl border border-hairline bg-white p-3 shadow-sm">
              <div className="flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2">
                <Search className="size-4 text-ink-mute" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search services…"
                  className="input-base min-w-0 flex-1 bg-transparent text-sm"
                />
              </div>
              <div className="mt-2 flex items-center gap-1.5 overflow-x-auto">
                <Filter className="size-3.5 shrink-0 text-ink-mute" />
                {([
                  { k: "all", l: "All" },
                  { k: "vps", l: "VPS" },
                  { k: "shared", l: "Shared" },
                  { k: "cloud", l: "Cloud" },
                ] as const).map((f) => (
                  <button
                    key={f.k}
                    onClick={() => setFilter(f.k)}
                    className={`max-md:min-h-10 max-md:px-3.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      filter === f.k ? "bg-brand-dark text-white" : "bg-surface-muted text-ink-soft hover:bg-brand/10 hover:text-brand"
                    }`}
                  >
                    {f.l}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-1.5 overflow-x-auto border-t border-hairline pt-2">
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-ink-mute">Status</span>
                {([
                  { k: "all", l: "All" },
                  { k: "active", l: "Active" },
                  { k: "pending", l: "Pending" },
                  { k: "suspended", l: "Suspended" },
                  { k: "expired", l: "Expired" },
                ] as const).map((f) => (
                  <button
                    key={f.k}
                    onClick={() => setStatusFilter(f.k)}
                    className={`max-md:min-h-10 max-md:px-3.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      statusFilter === f.k ? "bg-brand-dark text-white" : "bg-surface-muted text-ink-soft hover:bg-brand/10 hover:text-brand"
                    }`}
                  >
                    {f.l}
                  </button>
                ))}
              </div>
              {/* Legend */}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-hairline pt-2 text-[10px] text-ink-mute">
                <span className="inline-flex items-center gap-1 font-bold uppercase tracking-widest"><Info className="size-3" /> Legend</span>
                <LegendDot color="bg-emerald-500" label="Active" />
                <LegendDot color="bg-amber-500" label="Unpaid" />
                <LegendDot color="bg-blue-500" label="Review" />
                <LegendDot color="bg-slate-500" label="Setup" />
                <LegendDot color="bg-rose-500" label="Suspended" />
                <LegendDot color="bg-zinc-400" label="Expired" />
              </div>
            </div>

            <div className={`overflow-hidden rounded-2xl border border-hairline bg-white shadow-sm transition-opacity duration-300 ${refreshing ? "opacity-70" : "opacity-100"}`}>
              {orders === null && (
                <ul className="divide-y divide-hairline">
                  {[0, 1, 2, 3].map((i) => (
                    <li key={i} className="flex items-center gap-3 px-4 py-3">
                      <div className="size-10 shrink-0 animate-pulse rounded-lg bg-surface-muted" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-2/3 animate-pulse rounded bg-surface-muted" />
                        <div className="h-2.5 w-1/2 animate-pulse rounded bg-surface-muted/70" />
                      </div>
                      <div className="h-5 w-14 animate-pulse rounded-full bg-surface-muted" />
                    </li>
                  ))}
                </ul>
              )}
              {orders && visible.length === 0 && (
                <div className="p-6 text-center text-sm text-ink-mute">No services found.</div>
              )}
              <ul className="divide-y divide-hairline">
                {visible.map((o) => {
                  const plan = getPlan(o.plan_id);
                  const isVps = plan?.category === "vps";
                  const isSelected = selectedId === o.id;
                  const period = servicePeriod(o);
                  return (
                    <li key={o.id}>
                      <button
                        onClick={() => openService(o.id)}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${
                          isSelected ? "bg-brand/[0.06]" : "hover:bg-surface-muted"
                        }`}
                      >
                        <div className={`grid size-10 shrink-0 place-items-center rounded-lg text-white shadow-sm ${
                          period.isExpired
                            ? "bg-gradient-to-br from-zinc-400 to-zinc-500"
                            : isVps ? "bg-gradient-to-br from-violet-500 to-purple-600" : "bg-gradient-to-br from-sky-500 to-blue-600"
                        }`}>
                          {isVps ? <Cpu className="size-4" /> : <HardDrive className="size-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-bold text-brand-dark">{plan?.name ?? o.plan_id}</div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-mute">
                            <span className="truncate font-mono">{o.domain ?? "no domain"}</span>
                          </div>
                        </div>
                        <StatusPill status={period.effectiveStatus} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>
          )}

          {/* DETAIL — only the clicked service */}
          {selected && (
            <div className="min-w-0 space-y-3">
              <button
                onClick={closeService}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-2 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand"
              >
                <ArrowLeft className="size-3.5" /> All services
              </button>
              <ServiceDetail order={selected} cred={selectedCred} />
            </div>
          )}
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

function ServiceDetail({ order, cred }: { order: Order; cred: Cred | null | undefined }) {
  const [showFull, setShowFull] = useState(false);
  const plan = getPlan(order.plan_id);
  const isVps = plan?.category === "vps";
  const period = servicePeriod(order);
  const expired = period.isExpired;
  const isActive = order.status === "active" && !expired;


  return (
    <div className="space-y-5">
      {/* Header card */}
      <div className="overflow-hidden rounded-2xl border border-hairline bg-white shadow-sm">
        <div className={`h-1 w-full ${isVps ? "bg-gradient-to-r from-violet-500 to-purple-600" : "bg-gradient-to-r from-sky-500 to-blue-600"}`} />
        <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
                isVps ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"
              }`}>
                {plan?.category}
              </span>
              <StatusPill status={period.effectiveStatus} />
              <span className="text-[11px] font-mono text-ink-mute">#{order.id.slice(0, 8).toUpperCase()}</span>
            </div>
            <h2 className="mt-2 truncate text-2xl font-extrabold text-brand-dark">{plan?.name}</h2>
            <p className="mt-1 text-sm text-ink-mute">
              {order.domain ? <><span className="font-mono">{order.domain}</span> · </> : null}
              {plan?.tagline}
            </p>
            {order.status === "active" && (
              <div className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                expired ? "bg-zinc-100 text-zinc-600" : period.isExpiringSoon ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700"
              }`}>
                <CalendarClock className="size-3.5" />
                {expired
                  ? `Plan ended on ${period.end.toLocaleDateString()}`
                  : `Renews ${period.end.toLocaleDateString()} · ${period.daysLeft} day${period.daysLeft === 1 ? "" : "s"} left`}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowFull((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-2 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand"
            >
              <Eye className="size-3.5" /> Full details
              <ChevronDown className={`size-3.5 transition-transform ${showFull ? "rotate-180" : ""}`} />
            </button>

            {isActive && cred?.login_url && (
              <a
                href={cred.login_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark px-3 py-2 text-xs font-bold text-white hover:bg-brand"
              >
                <ExternalLink className="size-3.5" /> Login to {cred.control_panel ?? "panel"}
              </a>
            )}
          </div>
        </div>

        {/* Spec strip */}
        <div className="grid grid-cols-1 gap-0 border-t border-hairline sm:grid-cols-4">
          <SpecCell icon={<Cpu className="size-3.5" />} label="vCPU / Websites" value={String(plan?.specs.vcpu ?? plan?.specs.websites ?? "—")} />
          <SpecCell icon={<Gauge className="size-3.5" />} label="RAM / Bandwidth" value={plan?.specs.ramGb ? `${plan.specs.ramGb} GB` : (plan?.specs.bandwidth ?? "—")} />
          <SpecCell icon={<HardDrive className="size-3.5" />} label="Storage" value={plan?.specs.storageGb ? `${plan.specs.storageGb} GB` : "—"} />
          <SpecCell icon={<Server className="size-3.5" />} label="Panel / Region" value={plan?.specs.panel ?? plan?.specs.location ?? "—"} last />
        </div>

        {/* Inline full details — everything the order page shows, right here */}
        {showFull && <FullDetails order={order} period={period} />}
      </div>


      {/* Server status — live probe */}
      {isActive && <LiveStatus order={order} cred={cred} period={period} />}

      {/* Port-by-port network reachability */}
      {isActive && cred && <PortStatus order={order} cred={cred} />}


      {/* Access info — locked once the paid period ends */}
      {isActive && cred ? (
        <AccessCard cred={cred} order={order} />
      ) : expired ? (
        <div className="rounded-2xl border border-zinc-300 bg-zinc-50 p-6">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 size-5 text-zinc-500" />
            <div className="min-w-0">
              <div className="font-bold text-brand-dark">Plan expired — access is switched off</div>
              <p className="mt-1 text-sm text-ink-mute">
                Your {period.cycle} term ended on {period.end.toLocaleDateString()}. Login, username, password, server IP
                and nameservers stay hidden until this service is renewed.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  to="/hosting"
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark px-4 py-2 text-xs font-bold text-white hover:bg-brand"
                >
                  <RotateCw className="size-3.5" /> Renew this service
                </Link>
                <a
                  href={`https://wa.me/919065210128?text=${encodeURIComponent(`Hi HyperHost, I want to renew order #${order.id.slice(0, 8).toUpperCase()}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-4 py-2 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand"
                >
                  <ShieldCheck className="size-3.5" /> Talk to billing
                </a>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 size-5 text-amber-600" />
            <div>
              <div className="font-bold text-amber-900">Access unlocks when your service goes Active</div>
              <p className="mt-1 text-sm text-amber-800/90">
                {order.status === "pending_payment"
                  ? "Complete your payment to start provisioning."
                  : order.status === "payment_review"
                    ? "Payment received — our team is verifying and will activate shortly."
                    : "This service is being prepared."}
              </p>
              {order.status === "pending_payment" && (
                <Link
                  to="/pay/$orderId"
                  params={{ orderId: order.id }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600"
                >
                  Complete payment <ExternalLink className="size-3" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}


      {/* Quick actions — everything a customer normally needs after buying */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ActionTile
          to="/orders/$orderId/receipt"
          params={{ orderId: order.id }}
          icon={<FileText className="size-4" />}
          title="Invoice & receipt"
          desc="Print, download or email PDF"
        />
        <ActionTile
          to="/dns-guide"
          icon={<Globe className="size-4" />}
          title="Domain & DNS"
          desc="Point your domain step by step"
        />
        {isActive ? (
          <ActionTile
            to="/services/$orderId"
            params={{ orderId: order.id }}
            icon={<Server className="size-4" />}
            title={isVps ? "Server controls" : "Hosting panel"}
            desc={isVps ? "Reboot, stats, console" : "Files, email, SSL, backups"}
          />
        ) : (
          <div className="rounded-2xl border border-dashed border-hairline bg-surface-muted/40 p-4 opacity-70">
            <span className="grid size-9 place-items-center rounded-xl bg-zinc-200/70 text-zinc-500">
              <Lock className="size-4" aria-hidden="true" />
            </span>
            <span className="mt-2.5 block text-sm font-bold text-ink-soft">{isVps ? "Server controls" : "Hosting panel"}</span>
            <span className="block text-xs text-ink-mute">{expired ? "Renew to unlock" : "Unlocks after activation"}</span>
          </div>
        )}

        <a
          href={`https://wa.me/919065210128?text=${encodeURIComponent(`Hi HyperHost, I need help with order #${order.id.slice(0, 8).toUpperCase()}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="group rounded-2xl border border-hairline bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShieldCheck className="size-4" aria-hidden="true" />
          </span>
          <span className="mt-2.5 block text-sm font-bold text-brand-dark">24×7 support</span>
          <span className="block text-xs text-ink-mute">Chat with an engineer on WhatsApp</span>
        </a>
      </div>
    </div>
  );
}

/** Small navigational tile used in the service quick-actions grid. */
function ActionTile({ to, params, icon, title, desc }: {
  to: string; params?: Record<string, string>; icon: React.ReactNode; title: string; desc: string;
}) {
  return (
    <Link
      to={to as any}
      params={params as any}
      className="group rounded-2xl border border-hairline bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
    >
      <span className="grid size-9 place-items-center rounded-xl bg-brand/5 text-brand">{icon}</span>
      <span className="mt-2.5 block text-sm font-bold text-brand-dark">{title}</span>
      <span className="block text-xs text-ink-mute">{desc}</span>
    </Link>
  );
}

/** Complete order + billing + plan breakdown, rendered inside My Services. */
function FullDetails({ order, period }: { order: Order; period: ReturnType<typeof servicePeriod> }) {
  const plan = getPlan(order.plan_id);
  const b = order.billing ?? {};
  const name = [b.firstName ?? b.first_name, b.lastName ?? b.last_name].filter(Boolean).join(" ") || b.fullName || b.name || "—";
  const address = [b.address1, b.address2, b.city, b.state, b.postcode, b.country].filter(Boolean).join(", ") || "—";

  return (
    <div className="border-t border-hairline bg-surface-muted/30">
      <div className="grid grid-cols-1 gap-5 p-6 lg:grid-cols-3">
        <DetailBlock title="Order" icon={<FileText className="size-3.5" />} rows={[
          ["Order ID", `#${order.id.slice(0, 8).toUpperCase()}`],
          ["Plan", plan?.name ?? order.plan_id],
          ["Category", (plan?.category ?? "—").toUpperCase()],
          ["Primary domain", order.domain ?? "—"],
          ["Placed on", new Date(order.created_at).toLocaleString()],
          ["Activated", order.activated_at ? new Date(order.activated_at).toLocaleString() : "—"],
        ]} />
        <DetailBlock title="Billing term" icon={<CreditCard className="size-3.5" />} rows={[
          ["Amount", `${inr(order.amount_inr)} / ${period.cycle}`],
          ["Cycle", `${period.cycle} (${period.months} month${period.months === 1 ? "" : "s"})`],
          ["Term start", period.start.toLocaleDateString()],
          [period.isExpired ? "Ended on" : "Renews on", period.end.toLocaleDateString()],
          ["Status", period.isExpired ? "Expired" : period.effectiveStatus.replace("_", " ")],
          ["Days left", period.isExpired ? "0" : String(Math.max(0, period.daysLeft))],
        ]} />
        <DetailBlock title="Billing contact" icon={<ShieldCheck className="size-3.5" />} rows={[
          ["Name", name],
          ["Email", b.email ?? "—"],
          ["Phone", b.phone ?? b.whatsapp ?? "—"],
          ["Company", b.company ?? "—"],
          ["Address", address],
        ]} />
      </div>
      {plan?.features?.length ? (
        <div className="border-t border-hairline px-6 py-5">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-ink-mute">What's included</div>
          <div className="flex flex-wrap gap-1.5">
            {plan.features.map((f) => (
              <span key={f} className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-ink-soft ring-1 ring-hairline">
                <CheckCircle2 className="size-3 text-emerald-600" /> {f}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DetailBlock({ title, icon, rows }: { title: string; icon: React.ReactNode; rows: [string, string][] }) {
  return (
    <div className="rounded-2xl border border-hairline bg-white p-4">
      <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-ink-mute">
        {icon} {title}
      </div>
      <dl className="space-y-1.5">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-3 text-xs">
            <dt className="shrink-0 text-ink-mute">{k}</dt>
            <dd className="min-w-0 break-words text-right font-semibold text-brand-dark">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}


function AccessCard({ cred, order }: { cred: Cred; order: Order }) {
  const [showPw, setShowPw] = useState(false);
  const isVps = getPlan(order.plan_id)?.category === "vps";
  const sshPort = (() => {
    const m = /:(\d{2,5})\s*$/.exec(cred.login_url ?? "");
    return m ? m[1] : "22";
  })();
  return (
    <div className="overflow-hidden rounded-2xl border border-hairline bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-hairline bg-gradient-to-r from-surface-muted to-white px-5 py-3">
        <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-brand-dark">
          <KeyRound className="size-4 text-brand" /> Access info
        </div>
        <div className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
          <ShieldCheck className="size-3" /> Encrypted
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-2">
        {isVps && cred.server_ip && <InfoRow label="VPS IP" value={cred.server_ip} mono />}
        {isVps && <InfoRow label="SSH port" value={sshPort} mono />}
        <InfoRow label="Username" value={cred.username} />
        <InfoRow
          label="Password"
          value={showPw ? cred.password : "••••••••••••"}
          copyValue={cred.password}
          action={
            <button onClick={() => setShowPw((s) => !s)} className="rounded p-1 hover:bg-surface-muted" aria-label="toggle">
              {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          }
        />
        {isVps && <InfoRow label="SSH command" value={`ssh ${cred.username}@${cred.server_ip ?? ""} -p ${sshPort}`} mono />}
        {!isVps && cred.server_ip && <InfoRow label="Server IP" value={cred.server_ip} mono />}
        {!isVps && <InfoRow label="Control panel" value={cred.control_panel ?? "cPanel"} />}
        {!isVps && order.domain && <InfoRow label="Primary domain" value={order.domain} mono />}
        <InfoRow label="Amount" value={inr(order.amount_inr) + " / " + (order.billing?.cycle ?? "mo")} />
      </div>
      {!isVps && cred.nameservers?.length ? (
        <div className="border-t border-hairline bg-surface-muted/40 p-5">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink-mute">
            <Globe className="size-3.5" /> Nameservers
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {cred.nameservers.map((ns, i) => (
              <InfoRow key={ns} label={`NS${i + 1}`} value={ns} mono />
            ))}
          </div>
          <Link to="/dns-guide" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline">
            Open DNS setup guide <ExternalLink className="size-3" />
          </Link>
        </div>
      ) : null}

    </div>
  );
}

function InfoRow({ label, value, copyValue, action, mono }: {
  label: string; value: string; copyValue?: string; action?: React.ReactNode; mono?: boolean;
}) {
  const { copy, copiedKey } = useCopy();
  const copied = copiedKey === label;
  return (
    <div className="rounded-xl border border-hairline bg-white px-3 py-2 transition-colors">
      <div className="text-[10px] font-bold uppercase tracking-widest text-ink-mute">{label}</div>
      <div className="mt-0.5 flex items-center gap-2">
        <div className={`min-w-0 flex-1 truncate text-sm text-brand-dark ${mono ? "font-mono" : "font-semibold"}`}>{value}</div>
        {action}
        <button
          onClick={() => copy(copyValue ?? value, label)}
          className="max-md:inline-grid max-md:size-10 max-md:shrink-0 max-md:place-items-center rounded p-1 text-ink-mute transition-colors hover:bg-surface-muted hover:text-brand"
          aria-label="copy"
        >
          {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
        </button>
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`size-1.5 rounded-full ${color}`} />
      <span className="font-semibold uppercase tracking-wider text-ink-soft">{label}</span>
    </span>
  );
}

function SpecCell({ icon, label, value, last }: { icon: React.ReactNode; label: string; value: string; last?: boolean }) {
  return (
    <div className={`flex items-center gap-3 px-5 py-3 ${last ? "" : "sm:border-r sm:border-hairline"} border-b border-hairline sm:border-b-0`}>
      <div className="grid size-8 place-items-center rounded-lg bg-surface-muted text-ink-soft">{icon}</div>
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-widest text-ink-mute">{label}</div>
        <div className="truncate text-sm font-bold text-brand-dark">{value}</div>
      </div>
    </div>
  );
}

/** Real reachability + real uptime/network figures for one service. */
function LiveStatus({ order, cred, period }: {
  order: Order; cred: Cred | null | undefined; period: ReturnType<typeof servicePeriod>;
}) {
  const probe = useServerFn(probeService);
  const [state, setState] = useState<{ online: boolean | null; latencyMs: number | null; checkedAt: Date | null }>(
    { online: null, latencyMs: null, checkedAt: null },
  );
  const [checks, setChecks] = useState({ ok: 0, total: 0 });
  const [busy, setBusy] = useState(false);

  const endpoint = cred?.login_url || cred?.server_ip || order.domain || "";
  const plan = getPlan(order.plan_id);
  const port = plan?.category === "vps"
    ? "1 Gbps port"
    : plan?.category === "cloud"
      ? "LiteSpeed edge + Cloudflare"
      : "cPanel shared hosting";

  const rawBandwidth = plan?.specs.bandwidth;
  const transfer = plan?.specs.bandwidthTb
    ? `${plan.specs.bandwidthTb} TB / mo`
    : typeof rawBandwidth === "string" && /unmetered/i.test(rawBandwidth)
      ? "Unmetered bandwidth"
      : typeof rawBandwidth === "string" && rawBandwidth
        ? `${rawBandwidth.replace(/\s+/g, "")} / mo`
        : "As per plan";

  const run = async () => {
    if (!endpoint || busy) return;
    setBusy(true);
    try {
      const r = await probe({ data: { url: endpoint, ip: cred?.server_ip ?? null } });
      setState({ online: r.online, latencyMs: r.latencyMs, checkedAt: new Date(r.checkedAt) });
      setChecks((c) => ({ ok: c.ok + (r.online ? 1 : 0), total: c.total + 1 }));
    } catch {
      setState((s) => ({ ...s, online: false, checkedAt: new Date() }));
      setChecks((c) => ({ ...c, total: c.total + 1 }));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let alive = true;
    const tick = async () => { if (alive) await run(); };
    tick();
    const t = setInterval(tick, 60_000);
    return () => { alive = false; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint]);

  const activeSince = order.activated_at ? new Date(order.activated_at) : new Date(order.created_at);
  const daysUp = Math.max(0, Math.floor((Date.now() - activeSince.getTime()) / 86_400_000));
  const sessionUptime = checks.total ? ((checks.ok / checks.total) * 100).toFixed(checks.ok === checks.total ? 0 : 1) : null;

  const statusValue = state.online === null ? (busy ? "Checking…" : "—") : state.online ? "Online" : "Unreachable";
  const statusTone = state.online === false ? "rose" : "emerald";

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatusTile
          icon={<Activity className="size-4" />}
          label="Server status"
          value={statusValue}
          sub={state.latencyMs != null ? `${state.latencyMs} ms response` : endpoint ? "Live check" : "No endpoint yet"}
          tone={statusTone}
          pulse={state.online === true}
        />
        <StatusTile
          icon={<Gauge className="size-4" />}
          label="Uptime"
          value={sessionUptime ? `${sessionUptime}%` : "—"}
          sub={`${daysUp} day${daysUp === 1 ? "" : "s"} live · renews ${period.end.toLocaleDateString()}`}
          tone="sky"
        />
        <StatusTile
          icon={<Network className="size-4" />}
          label="Network"
          value={transfer}
          sub={transfer.includes("Unmetered") ? `${port} · fair-use policy` : port}
          tone="violet"
        />
      </div>
      <div className="flex items-center gap-2 text-[11px] text-ink-mute">
        <span>
          {state.checkedAt ? `Last checked ${state.checkedAt.toLocaleTimeString()} · auto every 60s` : "Checking server…"}
        </span>
        <button
          onClick={run}
          disabled={busy || !endpoint}
          className="max-md:min-h-10 inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-2 py-1 font-bold text-brand-dark hover:border-brand hover:text-brand disabled:opacity-50"
        >
          <RefreshCw className={`size-3 ${busy ? "animate-spin" : ""}`} /> Check now
        </button>
      </div>
    </div>
  );
}

function StatusTile({ icon, label, value, sub, tone, pulse }: {
  icon: React.ReactNode; label: string; value: string; sub?: string;
  tone: "emerald" | "sky" | "violet" | "rose"; pulse?: boolean;
}) {
  const toneMap = {
    emerald: "from-emerald-50 to-white border-emerald-200 text-emerald-700",
    sky: "from-sky-50 to-white border-sky-200 text-sky-700",
    violet: "from-violet-50 to-white border-violet-200 text-violet-700",
    rose: "from-rose-50 to-white border-rose-200 text-rose-700",
  } as const;
  return (
    <div className={`rounded-2xl border bg-gradient-to-br p-4 ${toneMap[tone]}`}>
      <div className="flex items-center justify-between">
        <div className="grid size-8 place-items-center rounded-lg bg-white/70">{icon}</div>
        {pulse && <span className="size-2 animate-pulse rounded-full bg-emerald-500" />}
      </div>
      <div className="mt-3 truncate text-2xl font-extrabold text-brand-dark">{value}</div>
      <div className="mt-0.5 text-[11px] font-bold uppercase tracking-widest text-ink-mute">{label}</div>
      {sub && <div className="mt-1 truncate text-[11px] text-ink-mute">{sub}</div>}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const m: Record<string, { l: string; c: string; dot?: string; icon?: React.ReactNode }> = {
    active: { l: "Active", c: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500", icon: <CheckCircle2 className="size-3" /> },
    pending_payment: { l: "Unpaid", c: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
    payment_review: { l: "Review", c: "bg-blue-100 text-blue-700", dot: "bg-blue-500" },
    provisioning: { l: "Setup", c: "bg-slate-100 text-slate-700", dot: "bg-slate-500" },
    suspended: { l: "Suspended", c: "bg-rose-100 text-rose-700", dot: "bg-rose-500", icon: <PauseCircle className="size-3" /> },
    expired: { l: "Expired", c: "bg-zinc-100 text-zinc-600", dot: "bg-zinc-400", icon: <XCircle className="size-3" /> },
    cancelled: { l: "Cancelled", c: "bg-zinc-100 text-zinc-600", dot: "bg-zinc-400", icon: <XCircle className="size-3" /> },
  };
  const s = m[status] ?? { l: status, c: "bg-slate-100 text-slate-700", dot: "bg-slate-500" };
  return (
    <span className={`max-md:min-h-10 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${s.c}`}>
      {s.icon ?? <span className={`size-1.5 rounded-full ${s.dot}`} />} {s.l}
    </span>
  );
}


/** Port-by-port reachability grid so the customer sees exactly what is open. */
function PortStatus({ order, cred }: { order: Order; cred: Cred }) {
  const scan = useServerFn(probePorts);
  const plan = getPlan(order.plan_id);
  const category = (plan?.category ?? "shared") as "vps" | "cloud" | "shared";
  const host = cred.server_ip || cred.login_url || order.domain || "";

  const [ports, setPorts] = useState<PortResult[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async () => {
    if (!host || busy) return;
    setBusy(true); setErr(null);
    try {
      const r = await scan({ data: { host, category } });
      setPorts(r.ports);
      setCheckedAt(new Date(r.checkedAt));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Port scan failed");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { void run(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [host, category]);

  const open = ports?.filter((p) => p.state === "open").length ?? 0;

  return (
    <div className="rounded-2xl border border-hairline bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-brand/10 text-brand"><Radar className="size-4" /></span>
          <div>
            <div className="text-sm font-extrabold text-brand-dark">Network ports</div>
            <div className="text-[11px] text-ink-mute">
              {host ? `Scanning ${host}` : "No server endpoint yet"}
              {ports ? ` · ${open} of ${ports.length} reachable` : ""}
            </div>
          </div>
        </div>
        <button
          onClick={run}
          disabled={busy || !host}
          className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-[11px] font-bold text-brand-dark hover:border-brand hover:text-brand disabled:opacity-50"
        >
          <RefreshCw className={`size-3 ${busy ? "animate-spin" : ""}`} /> {busy ? "Scanning…" : "Re-scan ports"}
        </button>
      </div>

      {err && <div className="px-5 py-3 text-xs text-rose-600">{err}</div>}

      <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {(ports ?? Array.from({ length: 6 }, () => null)).map((p, i) => (
          <PortTile key={p?.port ?? i} port={p} loading={busy && !ports} />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-hairline px-5 py-3 text-[11px] text-ink-mute">
        <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-emerald-500" /> Open</span>
        <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-amber-500" /> Filtered (firewall)</span>
        <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-rose-500" /> Closed</span>
        <span className="ml-auto">{checkedAt ? `Last scan ${checkedAt.toLocaleTimeString()}` : ""}</span>
      </div>
    </div>
  );
}

function PortTile({ port, loading }: { port: PortResult | null; loading: boolean }) {
  if (!port) {
    return <div className={`h-[74px] rounded-xl border border-hairline bg-surface-muted ${loading ? "animate-pulse" : ""}`} />;
  }
  const tone = port.state === "open"
    ? "border-emerald-200 bg-emerald-50/60 text-emerald-700"
    : port.state === "filtered"
      ? "border-amber-200 bg-amber-50/60 text-amber-700"
      : "border-rose-200 bg-rose-50/60 text-rose-700";
  const dot = port.state === "open" ? "bg-emerald-500" : port.state === "filtered" ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className={`rounded-xl border p-3.5 ${tone}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold text-brand-dark">{port.label}</div>
          <div className="truncate text-[11px] text-ink-mute">{port.hint}</div>
        </div>
        <span className="shrink-0 rounded-md bg-white/80 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-dark">
          :{port.port}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
        <span className={`size-2 rounded-full ${dot} ${port.state === "open" ? "animate-pulse" : ""}`} />
        {port.state}
        {port.latencyMs != null && <span className="font-normal normal-case text-ink-mute">· {port.latencyMs} ms</span>}
      </div>
    </div>
  );
}
