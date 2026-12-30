import { useEffect, useState } from "react";
import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft, Copy, Check, ExternalLink, Server, Globe, KeyRound, Eye, EyeOff,
  Cpu, HardDrive, ShieldCheck, Clock, CreditCard, FileText, Loader2,
  History, Radio, Zap, RotateCw, Power, PowerOff, KeyRound as KeyIcon, Webhook,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getPlan, inr } from "@/lib/plans";
import { servicePeriod, canShowCredentials } from "@/lib/expiry";

import { useCopy } from "@/lib/use-copy";
import { VpsControls } from "@/components/service-details-modal";
import { CpanelPanel } from "@/components/cpanel-panel";
import { listOrderAudit } from "@/lib/audit.functions";

export const Route = createFileRoute("/_authenticated/services_/$orderId")({
  head: () => ({
    meta: [
      { title: "Manage service · HyperHost" },
      { name: "description", content: "Manage your HyperHost VPS or hosting service — credentials, nameservers, and power controls in one place." },
    ],
  }),
  component: ManageServicePage,
});

type Order = {
  id: string; plan_id: string; status: string; amount_inr: number;
  billing: any; domain: string | null; created_at: string; activated_at: string | null;
};
type Cred = {
  order_id: string; login_url: string; username: string; password: string;
  server_ip: string | null; nameservers: string[]; control_panel: string | null;
};
type AuditEntry = { id: string; action: string; category: string; details: any; actor_email: string | null; created_at: string };

function ManageServicePage() {
  const { orderId } = useParams({ from: "/_authenticated/services_/$orderId" });
  const navigate = useNavigate();
  const listAudit = useServerFn(listOrderAudit);
  const [order, setOrder] = useState<Order | null>(null);
  const [cred, setCred] = useState<Cred | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [statusPulse, setStatusPulse] = useState(false);
  const [lastStatusChange, setLastStatusChange] = useState<Date | null>(null);
  const { copy, copiedKey } = useCopy();

  const loadAudit = async () => {
    try { const r = await listAudit({ data: { orderId, limit: 30 } }); setAudit(r.entries as AuditEntry[]); } catch {}
  };

  useEffect(() => {
    let alive = true;
    let prevStatus: string | null = null;
    const fetchAll = async (silent = false) => {
      if (!silent) setLoading(true);
      const { data: o } = await supabase
        .from("orders")
        .select("id, plan_id, status, amount_inr, billing, domain, created_at, activated_at")
        .eq("id", orderId).maybeSingle();
      if (!alive) return;
      if (!o) { setOrder(null); setLoading(false); return; }
      const next = o as Order;
      if (prevStatus && prevStatus !== next.status) {
        setStatusPulse(true); setLastStatusChange(new Date());
        setTimeout(() => alive && setStatusPulse(false), 2000);
        loadAudit();
      }
      prevStatus = next.status;
      setOrder(next);
      if (canShowCredentials(next)) {
        const { data: c } = await supabase
          .from("credentials")
          .select("order_id, login_url, username, password, server_ip, nameservers, control_panel")
          .eq("order_id", orderId).maybeSingle();
        if (alive) setCred((c as Cred) ?? null);
      } else {
        setCred(null);
      }
      if (alive && !silent) setLoading(false);
    };
    fetchAll();
    loadAudit();
    const t = setInterval(() => fetchAll(true), 5000);
    return () => { alive = false; clearInterval(t); };
  }, [orderId]);

  if (loading) {
    return (
      <div className="min-h-[60vh] grid place-items-center text-ink-mute">
        <div className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Loading service…</div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container-page section-pad">
        <div className="mx-auto max-w-lg rounded-2xl border border-hairline bg-white p-8 text-center">
          <h1 className="text-xl font-extrabold text-brand-dark">Service not found</h1>
          <p className="mt-2 text-sm text-ink-mute">This order doesn't exist or you don't have access to it.</p>
          <Link to="/dashboard" className="btn-primary mt-5 inline-flex">Back to dashboard</Link>
        </div>
      </div>
    );
  }

  const plan = getPlan(order.plan_id);
  const isVps = plan?.category === "vps" || order.plan_id.toLowerCase().startsWith("vps");
  const period = servicePeriod(order);
  const expired = period.isExpired;
  const isActive = order.status === "active" && !expired;


  return (
    <div className="container-page section-pad">
      {/* Top bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => navigate({ to: "/dashboard" })}
          className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand"
        >
          <ArrowLeft className="size-3.5" /> Back to dashboard
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/orders/$orderId"
            params={{ orderId: order.id }}
            className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand"
          >
            <FileText className="size-3.5" /> Receipt
          </Link>
          {order.status === "pending_payment" && (
            <Link
              to="/pay/$orderId"
              params={{ orderId: order.id }}
              className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              <CreditCard className="size-3.5" /> Pay now
            </Link>
          )}
          {isActive && cred?.login_url && (
            <a
              href={cred.login_url}
              target="_blank"
              rel="noopener noreferrer"
              className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-full bg-brand-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-brand"
            >
              <ExternalLink className="size-3.5" /> Login to {cred.control_panel ?? "panel"}
            </a>
          )}
        </div>
      </div>

      {/* Hero header */}
      <div className={`overflow-hidden rounded-2xl ${isVps ? "bg-gradient-to-br from-violet-600 to-purple-700" : "bg-gradient-to-br from-sky-600 to-blue-700"} px-6 py-6 text-white shadow-lg sm:px-8 sm:py-7`}>
        <div className="flex items-center gap-4">
          <div className="grid size-12 place-items-center rounded-xl bg-white/20 backdrop-blur sm:size-14">
            {isVps ? <Cpu className="size-6" /> : <HardDrive className="size-6" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/80">
              {plan?.category} · <span className="font-mono">#{order.id.slice(0, 8).toUpperCase()}</span>
              <span className={`max-md:min-h-10 ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition-all ${
                isActive ? "bg-emerald-400/25 text-emerald-100" :
                order.status === "pending_payment" ? "bg-amber-400/25 text-amber-100" :
                order.status === "payment_review" ? "bg-sky-400/25 text-sky-100" :
                "bg-white/15 text-white/90"
              } ${statusPulse ? "ring-2 ring-white/70 scale-110" : ""}`}>
                <Radio className={`size-2.5 ${statusPulse ? "animate-ping" : "animate-pulse"}`} />
                {expired ? "expired" : order.status.replace("_", " ")}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-white/70">
                <Webhook className="size-2.5" /> live · polling 5s
              </span>
            </div>
            <h1 className="mt-1 truncate text-2xl font-extrabold sm:text-3xl">{plan?.name ?? order.plan_id}</h1>
            <p className="mt-1 truncate text-sm text-white/80">
              {order.domain ? <span className="font-mono">{order.domain}</span> : "No domain set"} · {inr(order.amount_inr)} / {order.billing?.cycle ?? "mo"}
              {lastStatusChange && <span className="ml-2 text-white/60">· status updated {lastStatusChange.toLocaleTimeString()}</span>}
            </p>
          </div>
        </div>
      </div>


      {/* Body */}
      <div className="mt-6 space-y-6">
        {expired && (
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 text-sm text-zinc-800">
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 size-4 text-zinc-500" />
                <div>
                  <div className="font-bold">This service expired on {period.end.toLocaleDateString()}.</div>
                  <p className="mt-0.5 text-zinc-600">
                    Credentials, server IP, nameservers and panel controls stay hidden until the plan is renewed.
                  </p>
                </div>
              </div>
              <Link
                to="/checkout/$planId"
                params={{ planId: order.plan_id }}
                className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark px-4 py-2 text-xs font-bold text-white hover:bg-brand"
              >
                <CreditCard className="size-3.5" /> Renew now
              </Link>
            </div>
          </div>
        )}

        {!isActive && !expired && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <div className="flex items-start gap-2 text-sm text-amber-900">
              <Clock className="mt-0.5 size-4 text-amber-600" />
              <div>
                <div className="font-bold">Access unlocks once your service is Active.</div>
                <p className="mt-0.5 text-amber-800/90">
                  {order.status === "pending_payment" ? "Complete your payment to start provisioning." :
                    order.status === "payment_review" ? "Payment received — verification in progress." :
                    "Service is being prepared."}
                </p>
              </div>
            </div>
          </div>
        )}


        {isActive && cred && (
          <>
            {/* VPS controls — TOP for VPS orders */}
            {isVps && (
              <Card
                icon={<Server className="size-4 text-brand" />}
                title="VPS power & performance"
                badge={<span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase text-violet-700"><Cpu className="size-3" /> Virtualizor</span>}
              >
                <VpsControls orderId={order.id} loginUrl={cred.login_url} serverIp={cred.server_ip} />
              </Card>
            )}

            {/* Full cPanel control centre — hosting orders */}
            {!isVps && /cpanel/i.test(cred.control_panel ?? "cPanel") && (
              <CpanelPanel orderId={order.id} loginUrl={cred.login_url} />
            )}



            {/* Credentials */}
            <Card
              icon={<KeyRound className="size-4 text-brand" />}
              title="Access credentials"
              badge={<span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700"><ShieldCheck className="size-3" /> Encrypted</span>}
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Row label="Username" value={cred.username} copy={copy} copied={copiedKey === "Username"} />
                <Row
                  label="Password"
                  value={showPw ? cred.password : "••••••••••••"}
                  copyValue={cred.password}
                  copy={copy} copied={copiedKey === "Password"}
                  action={<button onClick={() => setShowPw((s) => !s)} className="rounded p-1 hover:bg-surface-muted" aria-label="toggle">{showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>}
                />
                {cred.server_ip && <Row label="Server IP" value={cred.server_ip} mono copy={copy} copied={copiedKey === "Server IP"} />}
                <Row label="Control panel" value={cred.control_panel ?? "cPanel"} copy={copy} copied={copiedKey === "Control panel"} />
                <Row label="Login URL" value={cred.login_url} copy={copy} copied={copiedKey === "Login URL"} />
                {order.domain && <Row label="Primary domain" value={order.domain} mono copy={copy} copied={copiedKey === "Primary domain"} />}
              </div>
            </Card>

            {/* Nameservers */}
            {cred.nameservers?.length ? (
              <Card icon={<Globe className="size-4 text-brand" />} title="Nameservers">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {cred.nameservers.map((ns, i) => (
                    <Row key={ns} label={`NS${i + 1}`} value={ns} mono copy={copy} copied={copiedKey === `NS${i + 1}`} />
                  ))}
                </div>
              </Card>
            ) : null}
          </>
        )}

        {isActive && !cred && (
          <div className="rounded-2xl border border-hairline bg-surface-muted/40 p-5 text-sm text-ink-mute">
            Credentials not attached yet. Please contact support.
          </div>
        )}

        {/* Audit log — every credential change, VPS power action, and payment event */}
        <Card
          icon={<History className="size-4 text-brand" />}
          title="Activity log"
          badge={<span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">{audit.length} events</span>}
        >
          {audit.length === 0 ? (
            <div className="py-8 text-center text-xs text-ink-mute">No activity yet. Credential edits, VPS actions, and payment webhooks will appear here.</div>
          ) : (
            <ol className="relative space-y-0 before:absolute before:left-[15px] before:top-1 before:bottom-1 before:w-px before:bg-hairline">
              {audit.map((e) => <AuditRow key={e.id} entry={e} />)}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}

function auditIcon(cat: string, action: string) {
  if (cat === "vps") {
    if (action.includes("start")) return <Power className="size-3.5" />;
    if (action.includes("stop")) return <PowerOff className="size-3.5" />;
    if (action.includes("reboot")) return <RotateCw className="size-3.5" />;
    if (action.includes("reset")) return <Zap className="size-3.5" />;
    return <Server className="size-3.5" />;
  }
  if (cat === "credentials") return <KeyIcon className="size-3.5" />;
  if (cat === "payment") return <Webhook className="size-3.5" />;
  return <History className="size-3.5" />;
}
function auditTone(cat: string) {
  return cat === "vps" ? "bg-violet-100 text-violet-700"
    : cat === "credentials" ? "bg-amber-100 text-amber-700"
    : cat === "payment" ? "bg-emerald-100 text-emerald-700"
    : cat === "admin" ? "bg-rose-100 text-rose-700"
    : "bg-slate-100 text-slate-700";
}
function AuditRow({ entry }: { entry: AuditEntry }) {
  const label = entry.action.replace(/_/g, " ");
  const msg = entry.details?.message ?? entry.details?.reference ?? entry.details?.newStatus ?? "";
  return (
    <li className="relative flex items-start gap-3 py-2.5 pl-0">
      <div className={`z-10 grid size-8 shrink-0 place-items-center rounded-full border-4 border-white ${auditTone(entry.category)}`}>
        {auditIcon(entry.category, entry.action)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <div className="text-sm font-bold capitalize text-brand-dark">{label}</div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-ink-mute">{entry.category}</div>
          {entry.details?.result === "failed" && <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-700">failed</span>}
        </div>
        {msg && <div className="mt-0.5 truncate text-xs text-ink-mute">{String(msg)}</div>}
        <div className="mt-0.5 text-[10px] text-ink-mute">
          {new Date(entry.created_at).toLocaleString()} · {entry.actor_email ?? "system"}
        </div>
      </div>
    </li>
  );
}



function Card({ icon, title, badge, children }: { icon: React.ReactNode; title: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-hairline bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
          {icon} {title}
        </div>
        {badge}
      </div>
      {children}
    </div>
  );
}

function Row({ label, value, copyValue, action, mono, copy, copied }: {
  label: string; value: string; copyValue?: string; action?: React.ReactNode; mono?: boolean;
  copy: (v: string, l?: string) => Promise<boolean>; copied: boolean;
}) {
  return (
    <div className="rounded-xl border border-hairline bg-white px-3 py-2">
      <div className="text-[10px] font-bold uppercase tracking-widest text-ink-mute">{label}</div>
      <div className="mt-0.5 flex items-center gap-2">
        <div className={`min-w-0 flex-1 truncate text-sm text-brand-dark ${mono ? "font-mono" : "font-semibold"}`}>{value}</div>
        {action}
        <button onClick={() => copy(copyValue ?? value, label)} className="max-md:inline-grid max-md:size-10 max-md:shrink-0 max-md:place-items-center rounded p-1 text-ink-mute transition-colors hover:bg-surface-muted hover:text-brand" aria-label="copy">
          {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
        </button>
      </div>
    </div>
  );
}
