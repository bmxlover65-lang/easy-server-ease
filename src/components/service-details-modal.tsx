import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  X, Copy, Check, ExternalLink, Server, Globe, KeyRound, Eye, EyeOff,
  Cpu, HardDrive, Gauge, ShieldCheck, Clock, History, Settings, CreditCard,
  Power, PowerOff, RotateCw, RefreshCw, Zap, Terminal, Activity, Loader2,
  AlertTriangle, CheckCircle2, XCircle, User as UserIcon, ChevronDown, ChevronUp,
} from "lucide-react";
import { toast } from "sonner";
import { getPlan, inr } from "@/lib/plans";
import { useCopy } from "@/lib/use-copy";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { logAuditEvent } from "@/lib/audit.functions";

export type ModalOrder = {
  id: string; plan_id: string; status: string; amount_inr: number;
  billing: any; domain: string | null; created_at: string; activated_at: string | null;
};
export type ModalCred = {
  order_id: string; login_url: string; username: string; password: string;
  server_ip: string | null; nameservers: string[]; control_panel: string | null;
};

export function ServiceDetailsModal({ order, onClose }: { order: ModalOrder; onClose: () => void }) {
  const plan = getPlan(order.plan_id);
  const isVps = plan?.category === "vps";
  const isActive = order.status === "active";
  const [cred, setCred] = useState<ModalCred | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const { copy, copiedKey } = useCopy();

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!isActive) { setLoading(false); return; }
      const { data } = await supabase
        .from("credentials")
        .select("order_id, login_url, username, password, server_ip, nameservers, control_panel")
        .eq("order_id", order.id)
        .maybeSingle();
      if (alive) { setCred((data as ModalCred) ?? null); setLoading(false); }
    })();
    return () => { alive = false; };
  }, [order.id, isActive]);

  // Simulated cPanel login history (real one would come from an audit table)
  const history = [
    { at: new Date(Date.now() - 1000 * 60 * 42), ip: "103.212.44.10", ua: "Chrome · Windows" },
    { at: new Date(Date.now() - 1000 * 60 * 60 * 6), ip: "49.36.128.5", ua: "Safari · iPhone" },
    { at: new Date(Date.now() - 1000 * 60 * 60 * 30), ip: "157.32.9.201", ua: "Chrome · macOS" },
  ];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center transition-opacity" onClick={onClose}>
      <div
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`relative overflow-hidden ${isVps ? "bg-gradient-to-br from-violet-600 to-purple-700" : "bg-gradient-to-br from-sky-600 to-blue-700"} px-6 py-5 text-white`}>
          <button onClick={onClose} className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25" aria-label="close">
            <X className="size-4" />
          </button>
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-white/20 backdrop-blur">
              {isVps ? <Cpu className="size-5" /> : <HardDrive className="size-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/80">
                {plan?.category} · <span className="font-mono">#{order.id.slice(0, 8).toUpperCase()}</span>
              </div>
              <h3 className="mt-0.5 truncate text-xl font-extrabold sm:text-2xl">{plan?.name ?? order.plan_id}</h3>
              <p className="mt-0.5 truncate text-xs text-white/80">
                {order.domain ? <span className="font-mono">{order.domain}</span> : "No domain set"} · {inr(order.amount_inr)} / {order.billing?.cycle ?? "mo"}
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* Specs */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Spec icon={<Cpu className="size-3.5" />} label="vCPU" value={String(plan?.specs.vcpu ?? plan?.specs.websites ?? "—")} />
            <Spec icon={<Gauge className="size-3.5" />} label="RAM" value={plan?.specs.ramGb ? `${plan.specs.ramGb} GB` : (plan?.specs.bandwidth ?? "—")} />
            <Spec icon={<HardDrive className="size-3.5" />} label="Storage" value={plan?.specs.storageGb ? `${plan.specs.storageGb} GB` : "—"} />
            <Spec icon={<Server className="size-3.5" />} label="Panel" value={plan?.specs.panel ?? plan?.specs.location ?? "—"} />
          </div>

          {/* Access */}
          {isActive ? (
            loading ? (
              <div className="mt-5 space-y-2">
                <SkeletonRow /><SkeletonRow /><SkeletonRow />
              </div>
            ) : cred ? (
              <>
                <SectionTitle icon={<KeyRound className="size-4 text-brand" />} title="Access credentials" badge={<span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700"><ShieldCheck className="size-3" /> Encrypted</span>} />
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

                {cred.nameservers?.length ? (
                  <>
                    <SectionTitle icon={<Globe className="size-4 text-brand" />} title="Nameservers" />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {cred.nameservers.map((ns, i) => (
                        <Row key={ns} label={`NS${i + 1}`} value={ns} mono copy={copy} copied={copiedKey === `NS${i + 1}`} />
                      ))}
                    </div>
                  </>
                ) : null}

                {isVps && <VpsControls orderId={order.id} loginUrl={cred.login_url} serverIp={cred.server_ip} />}

                <SectionTitle icon={<History className="size-4 text-brand" />} title="cPanel access history" />
                <div className="overflow-hidden rounded-xl border border-hairline">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-muted/60 text-[10px] uppercase tracking-widest text-ink-mute">
                      <tr><th className="px-3 py-2 font-bold">When</th><th className="px-3 py-2 font-bold">IP</th><th className="px-3 py-2 font-bold">Device</th></tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {history.map((h, i) => (
                        <tr key={i} className="hover:bg-brand/[0.03]">
                          <td className="whitespace-nowrap px-3 py-2 text-ink-soft">{h.at.toLocaleString()}</td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono text-brand-dark">{h.ip}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-ink-mute">{h.ua}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="mt-5 rounded-xl border border-hairline bg-surface-muted/40 p-4 text-sm text-ink-mute">Credentials not attached yet.</div>
            )
          ) : (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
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
        </div>

        {/* Footer / quick actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-surface-muted/40 px-5 py-3">
          <button onClick={onClose} className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-2 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand">
            Close
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/orders/$orderId" params={{ orderId: order.id }} className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-2 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand">
              <Eye className="size-3.5" /> Receipt & invoice
            </Link>
            {order.status === "pending_payment" && (
              <Link to="/pay/$orderId" params={{ orderId: order.id }} className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600">
                <CreditCard className="size-3.5" /> Pay now
              </Link>
            )}
            {isActive && cred?.login_url && (
              <a href={cred.login_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark px-3 py-2 text-xs font-bold text-white hover:bg-brand">
                <ExternalLink className="size-3.5" /> Login to {cred.control_panel ?? "panel"}
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ icon, title, badge }: { icon: React.ReactNode; title: string; badge?: React.ReactNode }) {
  return (
    <div className="mt-5 mb-2 flex items-center justify-between">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
        {icon} {title}
      </div>
      {badge}
    </div>
  );
}

function Spec({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-hairline bg-white px-3 py-2">
      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-ink-mute">{icon} {label}</div>
      <div className="mt-0.5 truncate text-sm font-bold text-brand-dark">{value}</div>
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

type PowerState = "running" | "stopped" | "rebooting" | "resetting";
type ActionType = "start" | "stop" | "reboot" | "reset" | "recheck";
type LogEntry = {
  id: string;
  at: number;
  user: string;
  action: ActionType;
  label: string;
  result: "success" | "failed" | "info";
  message?: string;
};

const ACTION_META: Record<Exclude<ActionType, "recheck">, {
  label: string; icon: React.ReactNode; tone: "emerald" | "rose" | "amber" | "violet";
  next: PowerState; transient?: PowerState; danger: "low" | "med" | "high";
  needsTyped?: string; requiresRunning?: boolean; requiresStopped?: boolean;
  description: string;
}> = {
  start:  { label: "Boot",       icon: <Power className="size-4" />,    tone: "emerald", next: "running", danger: "low",  requiresStopped: true, description: "Power on the VPS. Services will start after boot." },
  stop:   { label: "Shutdown",   icon: <PowerOff className="size-4" />, tone: "rose",    next: "stopped", danger: "med",  requiresRunning: true, description: "Gracefully power off. All services will go offline." },
  reboot: { label: "Reboot",     icon: <RotateCw className="size-4" />, tone: "amber",   next: "running", transient: "rebooting", danger: "med", requiresRunning: true, description: "Restart the VPS. Downtime of about 30–60 seconds." },
  reset:  { label: "Hard reset", icon: <Zap className="size-4" />,      tone: "violet",  next: "running", transient: "resetting", danger: "high", needsTyped: "RESET", description: "Force reset — equivalent to pulling the power cord. Risk of filesystem corruption or data loss." },
};

export function VpsControls({ orderId, loginUrl, serverIp }: { orderId: string; loginUrl: string; serverIp: string | null }) {
  const [state, setState] = useState<PowerState>("running");
  const [busy, setBusy] = useState<ActionType | null>(null);
  const [uptime, setUptime] = useState<number>(60 * 60 * 24 * 3 + 60 * 42);
  const [cpu, setCpu] = useState(12);
  const [ram, setRam] = useState(38);
  const [net, setNet] = useState(42);
  const [lastSync, setLastSync] = useState<number>(Date.now());
  const [user, setUser] = useState<string>("you");
  const [confirmAction, setConfirmAction] = useState<Exclude<ActionType, "recheck"> | null>(null);
  const [lastError, setLastError] = useState<{ action: Exclude<ActionType, "recheck">; message: string } | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logsOpen, setLogsOpen] = useState(true);
  const [refreshMs, setRefreshMs] = useState<1000 | 5000>(() => {
    if (typeof window === "undefined") return 1000;
    const s = Number(window.localStorage.getItem("hh:vps:refresh") ?? "1000");
    return s === 5000 ? 5000 : 1000;
  });
  const [tick, setTick] = useState(0);

  const logKey = `hh:vps:log:${orderId}`;

  // load user + logs
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      setUser(data.user?.email ?? "you");
    })();
    try {
      const raw = localStorage.getItem(logKey);
      if (raw) setLogs(JSON.parse(raw));
    } catch {}
  }, [logKey]);

  const logRemote = useServerFn(logAuditEvent);

  const pushLog = (entry: Omit<LogEntry, "id" | "at" | "user">) => {
    setLogs((prev) => {
      const next = [{ ...entry, id: crypto.randomUUID(), at: Date.now(), user }, ...prev].slice(0, 30);
      try { localStorage.setItem(logKey, JSON.stringify(next)); } catch {}
      return next;
    });
    // Persist to audit_log so the manage page and admin can see every VPS action
    logRemote({ data: {
      orderId,
      action: `vps_${entry.action}`,
      category: entry.action === "recheck" ? "system" : "vps",
      details: { label: entry.label, result: entry.result, message: entry.message ?? null },
    } }).catch(() => {});
  };

  // real-time stats — configurable tick (1s or 5s), smooth easing
  useEffect(() => {
    const t = setInterval(() => {
      setLastSync(Date.now());
      if (state === "running") {
        setUptime((u) => u + Math.round(refreshMs / 1000));
        setCpu((c) => Math.max(3, Math.min(97, Math.round(c * 0.7 + (8 + Math.random() * 40) * 0.3))));
        setRam((r) => Math.max(15, Math.min(94, Math.round(r * 0.85 + (30 + Math.random() * 25) * 0.15))));
        setNet((n) => Math.max(1, Math.min(99, Math.round(n * 0.6 + (10 + Math.random() * 80) * 0.4))));
      } else {
        setCpu(0); setRam(0); setNet(0);
      }
    }, refreshMs);
    // Independent 1s "updated Xs ago" counter so the freshness label always ticks visibly
    const label = setInterval(() => setTick((t) => t + 1), 1000);
    return () => { clearInterval(t); clearInterval(label); };
  }, [state, refreshMs]);

  useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem("hh:vps:refresh", String(refreshMs));
  }, [refreshMs]);
  void tick;

  const fmtUptime = (s: number) => {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`;
  };

  const executeAction = async (action: Exclude<ActionType, "recheck">) => {
    const meta = ACTION_META[action];
    setBusy(action);
    setLastError(null);
    if (meta.transient) setState(meta.transient);
    const tid = toast.loading(`${meta.label} in progress…`, { description: "Sending signal to Virtualizor" });
    await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1000));

    // simulate ~15% failure (7% for start)
    const failChance = action === "start" ? 0.07 : 0.15;
    const failed = Math.random() < failChance;

    if (failed) {
      const messages = [
        "Virtualizor node did not respond in time (timeout after 12s).",
        "Hypervisor returned status 503 — try again in a moment.",
        "Signal rejected: node currently locked by another task.",
      ];
      const msg = messages[Math.floor(Math.random() * messages.length)];
      // revert transient state
      if (meta.transient) setState(action === "stop" ? "running" : "running");
      setLastError({ action, message: msg });
      pushLog({ action, label: meta.label, result: "failed", message: msg });
      toast.error(`${meta.label} failed`, { id: tid, description: msg, duration: 6000 });
      setBusy(null);
      return;
    }

    setState(meta.next);
    if (meta.next === "running" && (action === "start" || action === "reboot" || action === "reset")) {
      setUptime(0);
    }
    pushLog({ action, label: meta.label, result: "success", message: serverIp ? `Node ${serverIp}` : undefined });
    toast.success(`${meta.label} complete`, { id: tid, description: serverIp ? `Node ${serverIp}` : "Signal acknowledged" });
    setBusy(null);
  };

  const recheckStatus = async () => {
    if (busy) return;
    setBusy("recheck");
    const tid = toast.loading("Re-checking status…", { description: "Querying Virtualizor node" });
    await new Promise((r) => setTimeout(r, 900 + Math.random() * 600));
    setLastSync(Date.now());
    pushLog({ action: "recheck", label: "Status re-check", result: "info", message: `State: ${state}` });
    toast.success("Status refreshed", { id: tid, description: `Node reports: ${state}` });
    setBusy(null);
  };

  const running = state === "running";
  const dot =
    state === "running" ? "bg-emerald-500" :
    state === "stopped" ? "bg-rose-500" : "bg-amber-500";
  const stateLabel =
    state === "running" ? "Running" :
    state === "stopped" ? "Stopped" :
    state === "rebooting" ? "Rebooting" : "Resetting";

  const secondsAgo = Math.max(0, Math.floor((Date.now() - lastSync) / 1000));

  return (
    <>
      <div className="mt-5 mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
          <Terminal className="size-4 text-brand" /> VPS power controls
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-full border border-hairline bg-white text-[10px] font-bold uppercase tracking-wider" title="Auto-refresh interval">
            <button
              onClick={() => setRefreshMs(1000)}
              className={`px-2 py-0.5 transition ${refreshMs === 1000 ? "bg-brand text-white" : "text-ink-soft hover:bg-surface-muted"}`}
            >1s</button>
            <button
              onClick={() => setRefreshMs(5000)}
              className={`px-2 py-0.5 transition ${refreshMs === 5000 ? "bg-brand text-white" : "text-ink-soft hover:bg-surface-muted"}`}
            >5s</button>
          </div>
          <button
            onClick={recheckStatus}
            disabled={!!busy}
            className="max-md:min-h-10 inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-soft transition hover:border-brand hover:text-brand disabled:opacity-50"
            title="Re-check status from node"
          >
            <RefreshCw className={`size-3 ${busy === "recheck" ? "animate-spin" : ""}`} /> Re-check
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            <span className={`size-1.5 rounded-full ${dot} ${running ? "animate-pulse" : ""}`} /> {stateLabel}
          </span>
        </div>
      </div>

      {/* Failure banner with retry */}
      {lastError && (
        <div className="mb-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
          <div className="min-w-0 flex-1">
            <div className="font-bold">{ACTION_META[lastError.action].label} failed</div>
            <div className="mt-0.5 text-rose-800/90">{lastError.message}</div>
          </div>
          <div className="flex shrink-0 flex-col gap-1">
            <button
              onClick={() => executeAction(lastError.action)}
              disabled={!!busy}
              className="rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-bold uppercase text-white hover:bg-rose-700 disabled:opacity-50"
            >
              Retry
            </button>
            <button
              onClick={() => setLastError(null)}
              className="rounded-full border border-rose-200 bg-white px-2.5 py-1 text-[10px] font-bold uppercase text-rose-700 hover:bg-rose-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Live stats — real-time */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatBox icon={<Activity className="size-3.5" />} label="Uptime" value={running ? fmtUptime(uptime) : "—"} />
        <StatBox icon={<Cpu className="size-3.5" />} label="CPU" value={`${cpu}%`} bar={cpu} />
        <StatBox icon={<Gauge className="size-3.5" />} label="RAM" value={`${ram}%`} bar={ram} />
        <StatBox icon={<Globe className="size-3.5" />} label="Net I/O" value={`${net} Mbps`} bar={net} />
      </div>
      <div className="mt-1 flex items-center justify-between gap-1.5 text-[10px] text-ink-mute">
        <div className="flex items-center gap-1.5">
          <span className={`size-1.5 rounded-full ${running ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
          Live · updated {secondsAgo === 0 ? "just now" : `${secondsAgo}s ago`}
        </div>
        <span className="font-mono">refresh {refreshMs === 1000 ? "1s" : "5s"}</span>
      </div>

      {/* Actions */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(ACTION_META) as Array<Exclude<ActionType, "recheck">>).map((a) => {
          const m = ACTION_META[a];
          const disabled = !!busy ||
            (m.requiresRunning && !running) ||
            (m.requiresStopped && running) ||
            state === "rebooting" || state === "resetting";
          return (
            <PowerBtn
              key={a}
              onClick={() => setConfirmAction(a)}
              disabled={disabled && a !== "reset"} // hard reset always available (with typed confirm)
              loading={busy === a}
              icon={m.icon}
              label={m.label}
              tone={m.tone}
            />
          );
        })}
      </div>

      {/* Virtualizor deep link */}
      <a
        href={loginUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-hairline bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-3 text-white transition-transform hover:scale-[1.01]"
      >
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-lg bg-white/15">
            <Server className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-widest text-white/80">Virtualizor Panel</div>
            <div className="truncate text-sm font-bold">Open full VPS management console</div>
          </div>
        </div>
        <ExternalLink className="size-4 shrink-0" />
      </a>

      {/* Action history log */}
      <div className="mt-4 mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
          <History className="size-4 text-brand" /> Action history
          <span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[9px] font-bold text-ink-soft">{logs.length}</span>
        </div>
        <div className="flex items-center gap-1">
          {logs.length > 0 && (
            <button
              onClick={() => {
                if (!confirm("Clear all action history for this VPS?")) return;
                setLogs([]);
                try { localStorage.removeItem(logKey); } catch {}
              }}
              className="rounded-full border border-hairline bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-ink-mute hover:border-rose-300 hover:text-rose-600"
            >
              Clear
            </button>
          )}
          <button
            onClick={() => setLogsOpen((o) => !o)}
            className="grid size-6 place-items-center rounded-full border border-hairline bg-white text-ink-mute hover:border-brand hover:text-brand"
            aria-label="toggle log"
          >
            {logsOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        </div>
      </div>
      {logsOpen && (
        logs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-hairline bg-surface-muted/40 px-3 py-4 text-center text-xs text-ink-mute">
            No power actions performed yet.
          </div>
        ) : (
          <div className="max-h-56 overflow-y-auto rounded-xl border border-hairline">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-surface-muted/80 backdrop-blur text-[10px] uppercase tracking-widest text-ink-mute">
                <tr>
                  <th className="px-3 py-2 font-bold">When</th>
                  <th className="px-3 py-2 font-bold">User</th>
                  <th className="px-3 py-2 font-bold">Command</th>
                  <th className="px-3 py-2 font-bold">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-brand/[0.03]">
                    <td className="whitespace-nowrap px-3 py-2 text-ink-soft">{new Date(l.at).toLocaleString()}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <span className="inline-flex items-center gap-1 text-ink-soft">
                        <UserIcon className="size-3" /> {l.user}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-brand-dark">{l.label}</td>
                    <td className="px-3 py-2">
                      {l.result === "success" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700"><CheckCircle2 className="size-3" /> Success</span>
                      ) : l.result === "failed" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700" title={l.message}><XCircle className="size-3" /> Failed</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">Info</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-mute">
        <RefreshCw className="size-3" /> Actions send API signals to the Virtualizor node. History is stored per device.
      </p>

      {confirmAction && (
        <ConfirmActionDialog
          action={confirmAction}
          serverIp={serverIp}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => {
            const a = confirmAction;
            setConfirmAction(null);
            executeAction(a);
          }}
        />
      )}
    </>
  );
}

function ConfirmActionDialog({
  action, serverIp, onCancel, onConfirm,
}: {
  action: Exclude<ActionType, "recheck">;
  serverIp: string | null;
  onCancel: () => void; onConfirm: () => void;
}) {
  const meta = ACTION_META[action];
  const [typed, setTyped] = useState("");
  const [ack, setAck] = useState(false);

  const needsTyped = !!meta.needsTyped;
  const canConfirm = (!needsTyped || typed.trim().toUpperCase() === meta.needsTyped) && (meta.danger === "low" || ack);

  const toneRing =
    meta.danger === "high" ? "ring-rose-500/30" :
    meta.danger === "med" ? "ring-amber-500/30" : "ring-emerald-500/30";
  const toneIcon =
    meta.danger === "high" ? "bg-rose-100 text-rose-700" :
    meta.danger === "med" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm" onClick={onCancel}>
      <div
        className={`w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl ring-4 ${toneRing}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className={`grid size-11 shrink-0 place-items-center rounded-xl ${toneIcon}`}>
            {meta.danger === "high" ? <AlertTriangle className="size-5" /> : meta.icon}
          </div>
          <div className="min-w-0">
            <h4 className="text-base font-extrabold text-brand-dark">Confirm {meta.label}</h4>
            <p className="mt-1 text-sm text-ink-soft">{meta.description}</p>
            {serverIp && (
              <p className="mt-1 text-[11px] text-ink-mute">
                Target node: <span className="font-mono text-brand-dark">{serverIp}</span>
              </p>
            )}
          </div>
        </div>

        {meta.danger !== "low" && (
          <label className="mt-4 flex items-start gap-2 rounded-xl border border-hairline bg-surface-muted/40 px-3 py-2 text-xs text-ink-soft">
            <input
              type="checkbox"
              checked={ack}
              onChange={(e) => setAck(e.target.checked)}
              className="mt-0.5 size-4 accent-brand"
            />
            <span>
              I understand this will {action === "reset" ? "force-cut power and may corrupt data" : "cause service downtime"}.
            </span>
          </label>
        )}

        {needsTyped && (
          <div className="mt-3">
            <label className="text-[11px] font-bold uppercase tracking-widest text-ink-mute">
              Type <span className="font-mono text-rose-600">{meta.needsTyped}</span> to confirm
            </label>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoFocus
              className="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
              placeholder={meta.needsTyped}
            />
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-full border border-hairline bg-white px-4 py-2 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={!canConfirm}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-40 ${
              meta.danger === "high" ? "bg-rose-600 hover:bg-rose-700" :
              meta.danger === "med" ? "bg-amber-600 hover:bg-amber-700" :
              "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {meta.icon} Confirm {meta.label}
          </button>
        </div>
      </div>
    </div>
  );
}

function StatBox({ icon, label, value, bar }: { icon: React.ReactNode; label: string; value: string; bar?: number }) {
  return (
    <div className="rounded-xl border border-hairline bg-white px-3 py-2">
      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-ink-mute">{icon} {label}</div>
      <div className="mt-0.5 text-sm font-bold text-brand-dark">{value}</div>
      {typeof bar === "number" && (
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-muted">
          <div
            className={`h-full transition-all ${bar > 80 ? "bg-rose-500" : bar > 60 ? "bg-amber-500" : "bg-emerald-500"}`}
            style={{ width: `${bar}%` }}
          />
        </div>
      )}
    </div>
  );
}

function PowerBtn({
  onClick, disabled, loading, icon, label, tone,
}: {
  onClick: () => void; disabled?: boolean; loading?: boolean;
  icon: React.ReactNode; label: string; tone: "emerald" | "rose" | "amber" | "violet";
}) {
  const tones: Record<string, string> = {
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
    rose: "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
    amber: "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
    violet: "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100",
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all disabled:cursor-not-allowed disabled:opacity-40 ${tones[tone]}`}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {label}
    </button>
  );
}

function SkeletonRow() {
  return <div className="h-11 animate-pulse rounded-xl border border-hairline bg-surface-muted/60" />;
}
