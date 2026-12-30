import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { PolicyNotice } from "@/components/policy-notice";
import { supabase } from "@/integrations/supabase/client";
import { getPlan, inr } from "@/lib/plans";
import { servicePeriod, canShowCredentials } from "@/lib/expiry";


import {
  LogOut, Server, Plus, Globe2, Receipt, LifeBuoy,
  ChevronRight, Cpu, ShieldCheck, Clock,
  ArrowUpRight, Sparkles, MessageCircle, Zap, CreditCard, HardDrive,
  Search, Filter, Eye, Settings, BookOpen, Wallet, ArrowUp, ArrowDown, ChevronLeft,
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
  const [creds, setCreds] = useState<Record<string, { login_url: string; username: string; server_ip: string | null }>>({});
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState("");
  const [query, setQuery] = useState("");

  const [filter, setFilter] = useState<"all" | "active" | "pending_payment" | "payment_review">("all");
  const [sortKey, setSortKey] = useState<"date" | "total" | "status">("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;
  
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
      const list = (data as Order[]) ?? [];
      setOrders(list);

      // Credentials only for services whose paid period is still running.
      const activeIds = list.filter((o) => canShowCredentials(o)).map((o) => o.id);

      if (activeIds.length) {
        const { data: cs } = await supabase
          .from("credentials")
          .select("order_id, login_url, username, server_ip")
          .in("order_id", activeIds);
        const map: Record<string, any> = {};
        (cs ?? []).forEach((c: any) => { map[c.order_id] = c; });
        setCreds(map);
      }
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
  const totalSpend = useMemo(
    () => (orders ?? []).filter((o) => o.status === "active").reduce((s, o) => s + (o.amount_inr || 0), 0),
    [orders],
  );

  const matches = (o: Order) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const plan = getPlan(o.plan_id);
    return (
      o.id.toLowerCase().includes(q) ||
      (o.domain ?? "").toLowerCase().includes(q) ||
      (plan?.name ?? "").toLowerCase().includes(q) ||
      (plan?.category ?? "").toLowerCase().includes(q)
    );
  };
  const filteredActive = active.filter(matches).filter((o) => filter === "all" || filter === "active" || o.status === filter);
  const filteredHistoryAll = (orders ?? [])
    .filter((o) => o.status !== "active")
    .filter(matches)
    .filter((o) => filter === "all" || o.status === filter);
  const sortedHistory = useMemo(() => {
    const arr = [...filteredHistoryAll];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "date") cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      else if (sortKey === "total") cmp = (a.amount_inr || 0) - (b.amount_inr || 0);
      else cmp = a.status.localeCompare(b.status);
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [filteredHistoryAll, sortKey, sortDir]);
  const totalPages = Math.max(1, Math.ceil(sortedHistory.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const filteredHistory = sortedHistory.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const toggleSort = (k: "date" | "total" | "status") => {
    if (sortKey === k) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir("desc"); }
    setPage(1);
  };

  const latestBilling = orders?.find((o) => o.billing?.address1)?.billing;
  const displayName = profile?.full_name || latestBilling?.fullName || email.split("@")[0] || "Client";
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="min-h-screen bg-surface">
      <SiteNav />

      {/* HERO */}
      <div className="relative overflow-hidden border-b border-hairline bg-gradient-to-br from-brand-dark via-brand-dark to-brand">
        <div className="pointer-events-none absolute inset-0 opacity-30" style={{
          backgroundImage: "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.15) 0, transparent 40%), radial-gradient(circle at 80% 60%, rgba(255,255,255,0.1) 0, transparent 40%)",
        }} />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }} />
        <div className="relative w-full px-4 py-6 sm:px-6 sm:py-10 lg:px-10 xl:px-12">
          <div className="flex flex-wrap items-end justify-between gap-4 sm:gap-6">
            <div className="min-w-0 max-sm:w-full">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white/90 backdrop-blur">
                <Sparkles className="size-3" /> Client Portal
              </div>
              <h1 className="mt-3 font-display text-[1.75rem] leading-tight font-normal break-words text-white min-[400px]:text-4xl sm:text-5xl">
                {greet}, <span className="italic">{displayName}</span>
              </h1>
              <p className="mt-2 max-w-xl text-sm text-white/70">
                Manage your services, credentials, invoices and DNS from one console. Everything you deploy with HyperHost lives here.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
              <Link
                to="/plan-finder"
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 max-sm:min-h-11 max-sm:flex-1 max-sm:justify-center max-sm:whitespace-nowrap text-xs font-bold text-brand-dark shadow-lg transition-all hover:-translate-y-0.5"
              >
                <Zap className="size-3.5" /> Find a plan
              </Link>
              <Link
                to="/hosting"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/5 px-4 py-2.5 max-sm:min-h-11 max-sm:flex-1 max-sm:justify-center max-sm:whitespace-nowrap text-xs font-bold text-white backdrop-blur transition-all hover:bg-white/15"
              >
                <Plus className="size-3.5" /> New order
              </Link>
              <button
                onClick={signOut}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/0 px-3 py-2.5 max-sm:min-h-11 max-sm:flex-1 max-sm:justify-center max-sm:whitespace-nowrap text-xs font-bold text-white/80 transition-all hover:bg-white/10"
              >
                <LogOut className="size-3.5" /> Sign out
              </button>
            </div>
          </div>

          {/* STAT STRIP */}
          <div className="mt-6 grid grid-cols-1 gap-3 min-[340px]:grid-cols-2 sm:mt-8 lg:grid-cols-4">
            <HeroStat icon={<Server className="size-4" />} value={active.length} label="Active services" />
            <HeroStat icon={<Globe2 className="size-4" />} value={domains.size} label="Domains" />
            <HeroStat icon={<Receipt className="size-4" />} value={unpaid.length + review.length} label="Unpaid invoices" flash={unpaid.length + review.length > 0} />
            <HeroStat icon={<CreditCard className="size-4" />} value={inr(totalSpend)} label="Monthly spend" isText />
          </div>
        </div>
      </div>

      <section className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-12">
        <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-[300px_1fr]">
          {/* SIDEBAR */}
          <aside className="min-w-0 space-y-5">
            <div className="rounded-2xl border border-hairline bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-start gap-3">
                <div className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-brand-dark text-lg font-black text-white shadow-brand">
                  {(displayName?.[0] ?? "U").toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-brand-dark max-md:break-words max-md:whitespace-normal">{displayName}</div>
                  <div className="truncate text-xs text-ink-mute max-md:break-all max-md:whitespace-normal">{email}</div>
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                    <ShieldCheck className="size-2.5" /> Verified
                  </div>
                </div>
              </div>

              {latestBilling ? (
                <div className="mt-4 space-y-0.5 border-t border-hairline pt-4 text-sm text-ink-soft">
                  {latestBilling.address1 && <div>{latestBilling.address1}</div>}
                  {latestBilling.address2 && <div>{latestBilling.address2}</div>}
                  <div>{[latestBilling.city, latestBilling.state, latestBilling.postcode].filter(Boolean).join(", ")}</div>
                  {latestBilling.country && <div>{latestBilling.country}</div>}
                </div>
              ) : (
                <p className="mt-4 border-t border-hairline pt-4 text-xs text-ink-mute">
                  Place your first order to set a billing address.
                </p>
              )}
            </div>

            <NavCard
              title="Quick Actions"
              items={[
                { icon: <Wallet className="size-4" />, label: "Wallet & Add Credit", to: "/wallet", tint: "emerald" },
                { icon: <HardDrive className="size-4" />, label: "Web Hosting", to: "/hosting", tint: "sky" },
                { icon: <Cpu className="size-4" />, label: "Cloud VPS", to: "/vps", tint: "violet" },
                { icon: <Zap className="size-4" />, label: "Plan Finder", to: "/plan-finder", tint: "amber" },
                { icon: <BookOpen className="size-4" />, label: "DNS Guide", to: "/dns-guide", tint: "emerald" },
              ]}
            />


            <div className="overflow-hidden rounded-2xl border border-hairline bg-gradient-to-br from-emerald-500 to-emerald-600 p-4 text-white shadow-md sm:p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/80">
                <LifeBuoy className="size-3.5" /> Support
              </div>
              <p className="mt-2 text-sm text-white/90">Need help? Our team is on WhatsApp 24×7.</p>
              <a
                href="https://wa.me/919065210128"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-white/95 px-3 py-2.5 max-md:min-h-11 text-xs font-bold text-emerald-700 transition-all hover:bg-white"
              >
                <MessageCircle className="size-3.5" /> Chat on WhatsApp
              </a>
            </div>
          </aside>

          {/* MAIN */}
          <div className="min-w-0 space-y-5 sm:space-y-6">
            {/* Attention */}
            {(unpaid.length > 0 || review.length > 0) && (
              <div className="overflow-hidden rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 to-white shadow-sm">
                <div className="flex items-center justify-between border-b border-amber-200 bg-amber-100/50 px-5 py-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                    <Clock className="size-4" /> Needs your attention
                  </div>
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    {unpaid.length + review.length}
                  </span>
                </div>
                <div className="divide-y divide-amber-100">
                  {unpaid.map((o) => (
                    <Link key={o.id} to="/pay/$orderId" params={{ orderId: o.id }} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-amber-50/60 sm:px-5">
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-brand-dark">#{o.id.slice(0, 8).toUpperCase()}</span>
                        <span className="mx-2 text-ink-mute">·</span>
                        <span className="font-semibold text-ink">{getPlan(o.plan_id)?.name}</span>
                        <span className="mx-2 text-ink-mute">·</span>
                        <span className="text-amber-700">Payment pending</span>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white transition-all hover:bg-amber-600">
                        Pay now <ArrowUpRight className="size-3" />
                      </span>
                    </Link>
                  ))}
                  {review.map((o) => (
                    <Link key={o.id} to="/orders/$orderId" params={{ orderId: o.id }} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-blue-50/60 sm:px-5">
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-brand-dark">#{o.id.slice(0, 8).toUpperCase()}</span>
                        <span className="mx-2 text-ink-mute">·</span>
                        <span className="font-semibold text-ink">{getPlan(o.plan_id)?.name}</span>
                        <span className="mx-2 text-ink-mute">·</span>
                        <span className="text-blue-700">Under review</span>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-500 px-3 py-1.5 text-xs font-bold text-white transition-all hover:bg-blue-600">
                        View <ArrowUpRight className="size-3" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* TOOLBAR: search + filter */}
            {orders && orders.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-hairline bg-white p-3 shadow-sm">
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-surface-muted px-3 py-2 max-sm:basis-full">
                  <Search className="size-4 shrink-0 text-ink-mute" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const hit = [...filteredActive, ...filteredHistoryAll][0];
                        if (hit) navigate({ to: "/services", search: { order: hit.id } });
                      }
                    }}
                    placeholder="Search or press Enter to jump — order ID, domain, plan, VPS…"
                    className="input-base min-w-0 flex-1 bg-transparent text-sm max-md:text-base"
                  />
                  {query.trim() && (
                    <span className="hidden shrink-0 rounded bg-brand/10 px-1.5 py-0.5 text-[9px] font-bold text-brand sm:inline">⏎ jump</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto max-sm:w-full">
                  <Filter className="size-3.5 shrink-0 text-ink-mute" />
                  {([
                    { k: "all", l: "All" },
                    { k: "active", l: "Active" },
                    { k: "payment_review", l: "Review" },
                    { k: "pending_payment", l: "Unpaid" },
                  ] as const).map((f) => (
                    <button
                      key={f.k}
                      onClick={() => setFilter(f.k)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-colors max-md:py-2 ${
                        filter === f.k
                          ? "bg-brand-dark text-white"
                          : "bg-surface-muted text-ink-soft hover:bg-brand/10 hover:text-brand"
                      }`}
                    >
                      {f.l}
                    </button>
                  ))}
                  <button
                    onClick={() => setQuery((q) => q === "vps" ? "" : "vps")}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-colors max-md:py-2 ${query === "vps" ? "bg-violet-600 text-white" : "bg-violet-50 text-violet-700 hover:bg-violet-100"}`}
                    title="Filter VPS only"
                  >
                    <Cpu className="mr-0.5 inline size-3" /> VPS
                  </button>
                </div>
              </div>
            )}

            {/* ACTIVE SERVICES */}
            <div className="overflow-hidden rounded-2xl border border-hairline bg-white shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-hairline bg-gradient-to-r from-surface-muted to-white px-4 py-4 sm:px-5">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-brand-dark">Your Services</h2>
                  <p className="mt-0.5 text-xs text-ink-mute">All active hosting & VPS accounts</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link to="/services" className="hidden items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand sm:inline-flex">
                    <Server className="size-3" /> Client Panel
                  </Link>
                  <Link to="/hosting" className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark px-3 py-1.5 max-md:min-h-10 max-md:px-4 text-xs font-bold text-white transition-all hover:bg-brand">
                    <Plus className="size-3" /> New
                  </Link>
                </div>
              </div>

              {orders === null && (
                <div className="divide-y divide-hairline">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center gap-4 px-5 py-4">
                      <div className="size-12 shrink-0 animate-pulse rounded-xl bg-surface-muted" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-40 animate-pulse rounded bg-surface-muted" />
                        <div className="h-2.5 w-60 animate-pulse rounded bg-surface-muted/70" />
                      </div>
                      <div className="h-7 w-20 animate-pulse rounded-lg bg-surface-muted" />
                    </div>
                  ))}
                </div>
              )}

              {orders && active.length === 0 && (
                <div className="px-5 py-8 text-center sm:p-12">
                  <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-brand/5 text-brand">
                    <Server className="size-7" />
                  </div>
                  <p className="mt-4 text-base font-bold text-brand-dark">No active services yet</p>
                  <p className="mt-1 text-sm text-ink-mute">Deploy your first hosting or VPS plan in 60 seconds.</p>
                  <Link
                    to="/plan-finder"
                    className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-brand-dark px-5 py-2.5 max-md:min-h-11 text-xs font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-brand hover:shadow-brand"
                  >
                    <Zap className="size-3.5" /> Find your plan
                  </Link>
                </div>
              )}

              {orders && active.length > 0 && filteredActive.length === 0 && (
                <div className="p-8 text-center text-sm text-ink-mute">No services match your search.</div>
              )}

              <div className="divide-y divide-hairline">
                {filteredActive.map((o) => {
                  const plan = getPlan(o.plan_id);
                  const isVps = plan?.category === "vps";
                  const cred = creds[o.id];
                  const specs = plan?.specs ?? ({} as Record<string, any>);
                  const chips = isVps
                    ? [
                        specs.vcpu ? `${specs.vcpu} vCPU` : null,
                        specs.ramGb ? `${specs.ramGb} GB RAM` : null,
                        specs.storageGb ? `${specs.storageGb} GB NVMe` : null,
                        specs.bandwidthTb ? `${specs.bandwidthTb} TB transfer` : null,
                      ]
                    : [
                        specs.websites ? `${specs.websites} website${specs.websites === 1 ? "" : "s"}` : null,
                        specs.storageGb ? `${specs.storageGb} GB SSD` : null,
                        specs.bandwidth ? `${specs.bandwidth} bandwidth` : null,
                        specs.panel ?? null,
                      ];
                  const period = servicePeriod(o);
                  const start = period.start;
                  const renew = period.end;
                  const expired = period.isExpired;
                  return (
                    <div key={o.id} className="group px-4 py-4 transition-colors hover:bg-brand/[0.03] sm:px-5">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                        <div className={`grid size-12 shrink-0 place-items-center rounded-xl text-white shadow-sm ${expired ? "bg-gradient-to-br from-zinc-400 to-zinc-500" : isVps ? "bg-gradient-to-br from-violet-500 to-purple-600" : "bg-gradient-to-br from-sky-500 to-blue-600"}`}>
                          {isVps ? <Cpu className="size-5" /> : <HardDrive className="size-5" />}
                        </div>
                        <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-4rem)]">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="min-w-0 truncate font-bold text-brand-dark">{plan?.name ?? o.plan_id}</div>
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${isVps ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"}`}>
                              {plan?.category}
                            </span>
                            {expired ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-600">
                                <span className="size-1.5 rounded-full bg-zinc-500" /> Expired
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" /> Online
                              </span>
                            )}
                            {!expired && period.isExpiringSoon && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                                {period.daysLeft}d left
                              </span>
                            )}
                          </div>
                          <div className="mt-1 truncate text-xs text-ink-mute max-sm:whitespace-normal max-sm:break-words">
                            {o.domain ? <span className="font-mono">{o.domain}</span> : "No domain set"} · Since {start.toLocaleDateString()} · {expired ? `Ended ${renew.toLocaleDateString()}` : `Renews ${renew.toLocaleDateString()}`}
                          </div>
                        </div>

                        <div className="text-right max-sm:text-left">
                          <div className="font-mono text-sm font-bold text-brand-dark">{inr(o.amount_inr)}</div>
                          <div className="text-[10px] uppercase text-ink-mute">{o.billing?.cycle ?? "monthly"}</div>
                        </div>
                        <div className="flex items-center gap-1.5 max-sm:ml-auto">
                          {!expired && cred?.login_url && (
                            <a
                              href={cred.login_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-brand-dark transition-colors hover:border-brand hover:text-brand"
                              title="Open control panel"
                            >
                              <ArrowUpRight className="size-3.5" /> Panel
                            </a>
                          )}
                          <Link
                            to="/services"
                            search={{ order: o.id }}
                            className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-brand hover:shadow-md"
                            title={`Manage ${plan?.name ?? o.plan_id}`}
                          >
                            <Settings className="size-3.5" /> Manage
                          </Link>
                        </div>

                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-0 sm:pl-16">
                        {chips.filter(Boolean).map((c) => (
                          <span key={String(c)} className="rounded-md bg-surface-muted px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                            {c}
                          </span>
                        ))}
                        {!expired && cred?.server_ip && (
                          <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-brand/5 px-2 py-1 font-mono break-all text-[10px] font-bold text-brand">
                            <Globe2 className="size-3" aria-hidden="true" /> {cred.server_ip}
                          </span>
                        )}
                        {!expired && cred?.username && (
                          <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-surface-muted px-2 py-1 font-mono break-all text-[10px] font-bold text-ink-soft">
                            <ShieldCheck className="size-3" aria-hidden="true" /> {cred.username}
                          </span>
                        )}
                        {expired && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-zinc-600">
                            Details locked — renew to unlock
                          </span>
                        )}

                      </div>
                    </div>
                  );
                })}
              </div>

            </div>



            {/* HISTORY */}
            {orders && orders.length > active.length && (
              <div className="overflow-hidden rounded-2xl border border-hairline bg-white shadow-sm">
                <div className="border-b border-hairline bg-gradient-to-r from-surface-muted to-white px-5 py-4">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-brand-dark">Recent Orders</h2>
                  <p className="mt-0.5 text-xs text-ink-mute">Order history & invoices</p>
                </div>
                <div className="scroll-x-hint overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white text-[10px] uppercase tracking-widest text-ink-mute">
                      <tr>
                        <th className="whitespace-nowrap px-5 py-2.5 font-bold">Order</th>
                        <th className="whitespace-nowrap px-5 py-2.5 font-bold">Product</th>
                        <th className="whitespace-nowrap px-5 py-2.5 font-bold">
                          <SortBtn active={sortKey === "date"} dir={sortDir} onClick={() => toggleSort("date")}>Date</SortBtn>
                        </th>
                        <th className="whitespace-nowrap px-5 py-2.5 font-bold">
                          <SortBtn active={sortKey === "total"} dir={sortDir} onClick={() => toggleSort("total")}>Total</SortBtn>
                        </th>
                        <th className="whitespace-nowrap px-5 py-2.5 font-bold">
                          <SortBtn active={sortKey === "status"} dir={sortDir} onClick={() => toggleSort("status")}>Status</SortBtn>
                        </th>
                        <th className="whitespace-nowrap px-5 py-2.5 text-right font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {filteredHistory.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-6 text-center text-xs text-ink-mute">
                            No orders match your search.
                          </td>
                        </tr>
                      )}
                      {filteredHistory.map((o) => (
                        <tr key={o.id} className="group hover:bg-brand/[0.03]">
                          <td className="whitespace-nowrap px-5 py-3">
                            <Link to="/orders/$orderId" params={{ orderId: o.id }} className="font-mono text-xs font-bold text-brand hover:underline">
                              #{o.id.slice(0, 8).toUpperCase()}
                            </Link>
                          </td>
                          <td className="px-5 py-3 font-semibold text-ink">{getPlan(o.plan_id)?.name}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-xs text-ink-mute">{new Date(o.created_at).toLocaleDateString()}</td>
                          <td className="whitespace-nowrap px-5 py-3 font-mono font-semibold">{inr(o.amount_inr)}</td>
                          <td className="whitespace-nowrap px-5 py-3"><OrderStatus status={o.status} /></td>
                          <td className="whitespace-nowrap px-5 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <Link
                                to="/services"
                                search={{ order: o.id }}
                                className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md bg-brand-dark px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition-all hover:bg-brand hover:shadow"
                              >
                                <Settings className="size-3" /> Manage
                              </Link>

                              {o.status === "pending_payment" && (
                                <Link
                                  to="/pay/$orderId"
                                  params={{ orderId: o.id }}
                                  className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md bg-amber-500 px-2 py-1 text-[11px] font-bold text-white hover:bg-amber-600"
                                >
                                  <CreditCard className="size-3" /> Pay
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {sortedHistory.length > PAGE_SIZE && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-surface-muted/40 px-5 py-3 text-xs">
                    <div className="text-ink-mute">
                      Showing <span className="font-bold text-brand-dark">{(currentPage - 1) * PAGE_SIZE + 1}</span>–
                      <span className="font-bold text-brand-dark">{Math.min(currentPage * PAGE_SIZE, sortedHistory.length)}</span> of{" "}
                      <span className="font-bold text-brand-dark">{sortedHistory.length}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md border border-hairline bg-white px-2 py-1 font-bold text-ink-soft hover:border-brand hover:text-brand disabled:opacity-40"
                      >
                        <ChevronLeft className="size-3" /> Prev
                      </button>
                      <span className="px-2 font-bold text-brand-dark">{currentPage} / {totalPages}</span>
                      <button
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md border border-hairline bg-white px-2 py-1 font-bold text-ink-soft hover:border-brand hover:text-brand disabled:opacity-40"
                      >
                        Next <ChevronRight className="size-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <AccountSecurity />

          </div>

        </div>
      </section>
      <SiteFooter />
      <PolicyNotice />
      
    </div>
  );
}


/** Lets a signed-in customer change their own dashboard login password. */
function AccountSecurity() {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setMsg(null);
    if (pw.length < 8) { setMsg({ ok: false, text: "Password must be at least 8 characters." }); return; }
    if (pw !== confirm) { setMsg({ ok: false, text: "Both passwords must match." }); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    setPw(""); setConfirm("");
    setMsg({ ok: true, text: "Password updated — use it the next time you sign in." });
  }

  return (
    <div className="rounded-2xl border border-hairline bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand">
            <ShieldCheck className="size-3.5" /> Account security
          </div>
          <h3 className="mt-1 text-lg font-extrabold text-brand-dark">Change your login password</h3>
          <p className="text-xs text-ink-mute">This is your HyperHost dashboard password — not your cPanel or VPS password.</p>
        </div>
        <button onClick={() => setShow(!show)} className="rounded-lg border border-hairline bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink-soft hover:border-brand hover:text-brand max-md:min-h-11 max-md:px-3.5">
          {show ? "Hide characters" : "Show characters"}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-ink-mute">New password</span>
          <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password"
            className="w-full min-w-0 rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-brand max-md:py-2.5 max-md:text-base" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-ink-mute">Confirm password</span>
          <input type={show ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password"
            className="w-full min-w-0 rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-brand max-md:py-2.5 max-md:text-base" />
        </label>
      </div>

      {msg && (
        <div className={`mt-3 rounded-lg border p-3 text-xs font-semibold ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
          {msg.text}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={save} disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand disabled:opacity-50 max-md:min-h-11 max-sm:w-full max-sm:justify-center">
          {busy ? "Saving…" : "Update password"}
        </button>
        <span className="min-w-0 text-[11px] text-ink-mute max-sm:basis-full">Forgot it instead? Sign out and use “Forgot password” on the sign-in page, or ask support to reset it for you.</span>
      </div>
    </div>
  );
}

function HeroStat({ icon, value, label, flash, isText }: { icon: React.ReactNode; value: number | string; label: string; flash?: boolean; isText?: boolean }) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur transition-all hover:bg-white/15 sm:p-4">
      <div className="flex items-center justify-between">
        <div className="grid size-8 place-items-center rounded-lg bg-white/15 text-white">{icon}</div>
        {flash && <span className="size-2 animate-pulse rounded-full bg-amber-300" />}
      </div>
      <div className={`mt-3 font-extrabold break-words text-white ${isText ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"}`}>{value}</div>
      <div className="mt-1 text-[11px] font-semibold break-words uppercase tracking-wider text-white/70">{label}</div>
    </div>
  );
}

function SortBtn({ active, dir, onClick, children }: { active: boolean; dir: "asc" | "desc"; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`inline-flex max-md:min-h-11 items-center gap-1 rounded px-1 py-0.5 uppercase tracking-widest transition ${active ? "text-brand" : "hover:text-brand"}`}>
      {children}
      {active ? (dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : null}
    </button>
  );
}


function NavCard({ title, items }: { title: string; items: { icon: React.ReactNode; label: string; to: string; tint: string }[] }) {
  const tintMap: Record<string, string> = {
    sky: "bg-sky-100 text-sky-700",
    violet: "bg-violet-100 text-violet-700",
    amber: "bg-amber-100 text-amber-700",
    emerald: "bg-emerald-100 text-emerald-700",
  };
  return (
    <div className="rounded-2xl border border-hairline bg-white p-4 shadow-sm sm:p-5">
      <h3 className="text-xs font-bold uppercase tracking-widest text-ink-mute">{title}</h3>
      <div className="mt-3 space-y-1">
        {items.map((it) => (
          <Link
            key={it.to}
            to={it.to}
            className="group flex items-center justify-between gap-3 rounded-lg px-2 py-2 max-md:min-h-11 text-sm font-semibold text-ink-soft transition-colors hover:bg-brand/5 hover:text-brand"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${tintMap[it.tint] ?? "bg-surface-muted text-ink"}`}>{it.icon}</span>
              <span className="min-w-0 truncate">{it.label}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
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
