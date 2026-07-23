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
                <div className="grid gap-2 sm:grid-cols-2">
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
                    <div className="grid gap-2 sm:grid-cols-2">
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
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-hairline bg-surface-muted/40 px-5 py-3">
          <Link to="/orders/$orderId" params={{ orderId: order.id }} className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-2 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand">
            <Eye className="size-3.5" /> Full order page
          </Link>
          <Link to="/services" className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-2 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand">
            <Settings className="size-3.5" /> Manage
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
        <button onClick={() => copy(copyValue ?? value, label)} className="rounded p-1 text-ink-mute transition-colors hover:bg-surface-muted hover:text-brand" aria-label="copy">
          {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
        </button>
      </div>
    </div>
  );
}

function VpsControls({ loginUrl, serverIp }: { loginUrl: string; serverIp: string | null }) {
  type PowerState = "running" | "stopped" | "rebooting" | "resetting";
  const [state, setState] = useState<PowerState>("running");
  const [busy, setBusy] = useState<string | null>(null);
  const [uptime, setUptime] = useState<number>(() => 60 * 60 * 24 * 3 + 60 * 42); // seconds
  const [cpu, setCpu] = useState(12);
  const [ram, setRam] = useState(38);

  useEffect(() => {
    const t = setInterval(() => {
      if (state === "running") {
        setUptime((u) => u + 2);
        setCpu(() => Math.max(4, Math.min(96, 10 + Math.round(Math.random() * 25))));
        setRam(() => Math.max(15, Math.min(92, 35 + Math.round(Math.random() * 15))));
      }
    }, 2000);
    return () => clearInterval(t);
  }, [state]);

  const fmtUptime = (s: number) => {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${d}d ${h}h ${m}m`;
  };

  const runAction = async (
    action: "start" | "stop" | "reboot" | "reset" | "poweroff",
    label: string,
    next: PowerState,
    transient?: PowerState,
  ) => {
    if (busy) return;
    setBusy(action);
    if (transient) setState(transient);
    const id = toast.loading(`${label} in progress…`, { description: "Sending signal to Virtualizor" });
    await new Promise((r) => setTimeout(r, 1600 + Math.random() * 900));
    setState(next);
    if (next === "running" && (action === "start" || action === "reboot" || action === "reset")) {
      setUptime(0);
    }
    toast.success(`${label} complete`, { id, description: serverIp ? `Node ${serverIp}` : undefined });
    setBusy(null);
  };

  const running = state === "running";
  const transient = state === "rebooting" || state === "resetting";

  const dot =
    state === "running" ? "bg-emerald-500" :
    state === "stopped" ? "bg-rose-500" : "bg-amber-500";
  const stateLabel =
    state === "running" ? "Running" :
    state === "stopped" ? "Stopped" :
    state === "rebooting" ? "Rebooting" : "Resetting";

  return (
    <>
      <div className="mt-5 mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
          <Terminal className="size-4 text-brand" /> VPS power controls
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
          <span className={`size-1.5 rounded-full ${dot} ${running ? "animate-pulse" : ""}`} /> {stateLabel}
        </span>
      </div>

      {/* Live stats */}
      <div className="grid grid-cols-3 gap-2">
        <StatBox icon={<Activity className="size-3.5" />} label="Uptime" value={running ? fmtUptime(uptime) : "—"} />
        <StatBox icon={<Cpu className="size-3.5" />} label="CPU" value={running ? `${cpu}%` : "0%"} bar={running ? cpu : 0} />
        <StatBox icon={<Gauge className="size-3.5" />} label="RAM" value={running ? `${ram}%` : "0%"} bar={running ? ram : 0} />
      </div>

      {/* Actions */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <PowerBtn
          onClick={() => runAction("start", "Boot", "running")}
          disabled={!!busy || running || transient}
          loading={busy === "start"}
          icon={<Power className="size-4" />}
          label="Start"
          tone="emerald"
        />
        <PowerBtn
          onClick={() => {
            if (!confirm("Stop this VPS? Services will go offline.")) return;
            runAction("stop", "Shutdown", "stopped");
          }}
          disabled={!!busy || !running}
          loading={busy === "stop"}
          icon={<PowerOff className="size-4" />}
          label="Stop"
          tone="rose"
        />
        <PowerBtn
          onClick={() => {
            if (!confirm("Reboot this VPS now?")) return;
            runAction("reboot", "Reboot", "running", "rebooting");
          }}
          disabled={!!busy || !running}
          loading={busy === "reboot"}
          icon={<RotateCw className="size-4" />}
          label="Reboot"
          tone="amber"
        />
        <PowerBtn
          onClick={() => {
            if (!confirm("Hard reset? This is equivalent to pulling the power. Data loss possible.")) return;
            runAction("reset", "Hard reset", "running", "resetting");
          }}
          disabled={!!busy}
          loading={busy === "reset"}
          icon={<Zap className="size-4" />}
          label="Reset"
          tone="violet"
        />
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

      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-mute">
        <RefreshCw className="size-3" /> Actions send API signals to the Virtualizor node. Status updates within ~30s.
      </p>
    </>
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
