import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  HardDrive, Gauge, Boxes, Mail, Database, Globe2, Folder, ShieldCheck, Wrench,
  ExternalLink, Loader2, RefreshCw, AlertTriangle, Server, CheckCircle2, PauseCircle,
  LayoutGrid, FileArchive, Activity, KeyRound,
} from "lucide-react";
import { toast } from "sonner";
import { whmOrderAccount, whmLoginSession } from "@/lib/whm.functions";

export type CpanelAccount = {
  user: string; domain: string; email: string; plan: string; ip: string;
  suspended: boolean; suspendReason: string; startDate: string;
  shell: string; theme: string; partition: string;
  maxAddons: string; maxParked: string; maxSub: string; maxSql: string; maxPop: string; maxFtp: string; maxLists: string;
  inodesUsed: number | null; inodesLimit: number | null;
  diskUsedMb: number | null; diskLimitMb: number | null;
  bwUsedMb: number | null; bwLimitMb: number | null;
  backup: boolean; hasCgi: boolean; isLocked: boolean;
  maxEmailPerHour: string | null; outgoingMailSuspended: boolean;
};

const SHORTCUTS: { label: string; icon: React.ReactNode; goto: string }[] = [
  { label: "File Manager", icon: <Folder className="size-4" />, goto: "/frontend/jupiter/filemanager/index.html" },
  { label: "Email Accounts", icon: <Mail className="size-4" />, goto: "/frontend/jupiter/email_accounts/index.html" },
  { label: "Databases", icon: <Database className="size-4" />, goto: "/frontend/jupiter/sql/index.html" },
  { label: "phpMyAdmin", icon: <LayoutGrid className="size-4" />, goto: "/3rdparty/phpMyAdmin/index.php" },
  { label: "WordPress / Apps", icon: <Boxes className="size-4" />, goto: "/frontend/jupiter/softaculous/index.live.php" },
  { label: "SSL Status", icon: <ShieldCheck className="size-4" />, goto: "/frontend/jupiter/security/tls_status/index.html" },
  { label: "Zone Editor (DNS)", icon: <Globe2 className="size-4" />, goto: "/frontend/jupiter/zone_editor/index.html" },
  { label: "Backups", icon: <FileArchive className="size-4" />, goto: "/frontend/jupiter/backup/index.html" },
  { label: "Metrics", icon: <Activity className="size-4" />, goto: "/frontend/jupiter/stats/index.html" },
  { label: "Domains", icon: <Server className="size-4" />, goto: "/frontend/jupiter/domains/index.html" },
];

function fmtMb(mb: number | null): string {
  if (mb === null) return "Unlimited";
  if (mb >= 1024) return `${(mb / 1024).toFixed(mb >= 10240 ? 0 : 1)} GB`;
  return `${Math.round(mb)} MB`;
}
function pct(used: number | null, limit: number | null): number | null {
  if (used === null || limit === null || limit <= 0) return null;
  return Math.min(100, Math.round((used / limit) * 100));
}

export function CpanelPanel({ orderId, loginUrl }: { orderId: string; loginUrl: string }) {
  const fetchAccount = useServerFn(whmOrderAccount);
  const session = useServerFn(whmLoginSession);
  const [account, setAccount] = useState<CpanelAccount | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ssoBusy, setSsoBusy] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = async (silent = false) => {
    silent ? setRefreshing(true) : setLoading(true);
    try {
      const r = await fetchAccount({ data: { orderId } });
      if (r.available) { setAccount(r.account as CpanelAccount); setReason(null); }
      else { setAccount(null); setReason(r.reason ?? "unavailable"); }
      setUpdatedAt(new Date());
    } catch (e) {
      setReason(e instanceof Error ? e.message : "unavailable");
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [orderId]);

  async function openCpanel(goto?: string, label = "cPanel") {
    setSsoBusy(label);
    try {
      const r = await session({ data: { orderId, gotoUri: goto ?? "" } });
      window.open(r.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      window.open(loginUrl, "_blank", "noopener,noreferrer");
      toast.message("Opened cPanel login", { description: e instanceof Error ? e.message : "Single sign-on unavailable — sign in with your username and password." });
    } finally { setSsoBusy(null); }
  }

  const diskPct = pct(account?.diskUsedMb ?? null, account?.diskLimitMb ?? null);
  const bwPct = pct(account?.bwUsedMb ?? null, account?.bwLimitMb ?? null);
  const inodePct = pct(account?.inodesUsed ?? null, account?.inodesLimit ?? null);

  return (
    <div className="space-y-5">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-gradient-to-r from-sky-50 to-white p-4">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-sky-600 text-white"><LayoutGrid className="size-5" /></div>
          <div>
            <div className="text-sm font-extrabold text-brand-dark">cPanel control panel</div>
            <div className="text-[11px] text-ink-mute">
              {account ? <>Account <span className="font-mono">{account.user}</span> · {account.domain}</> : "Your hosting account dashboard"}
              {updatedAt && <> · synced {updatedAt.toLocaleTimeString()}</>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {account && (
            account.suspended
              ? <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-[10px] font-bold uppercase text-rose-700"><PauseCircle className="size-3" /> Suspended</span>
              : <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-700"><CheckCircle2 className="size-3" /> Running</span>
          )}
          <button onClick={() => load(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand">
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </button>
          <button onClick={() => openCpanel(undefined, "cPanel")} disabled={ssoBusy === "cPanel"} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-brand disabled:opacity-60">
            {ssoBusy === "cPanel" ? <Loader2 className="size-3.5 animate-spin" /> : <ExternalLink className="size-3.5" />} One-click login
          </button>
        </div>
      </div>

      {loading && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl border border-hairline bg-surface-muted/60" />)}
        </div>
      )}

      {!loading && !account && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-4 text-amber-600" />
            <div>
              <div className="font-bold">Live cPanel stats are not available right now.</div>
              <p className="mt-0.5 text-amber-800/90">
                {reason === "not_configured" ? "Server link is being configured — your credentials below still work."
                  : reason === "not_cpanel" ? "This service does not use cPanel."
                  : reason === "no_credentials" ? "Credentials are not attached to this order yet."
                  : reason === "not_found" ? "This account was not found on the hosting server."
                  : String(reason)}
              </p>
            </div>
          </div>
        </div>
      )}

      {account && (
        <>
          {/* Usage meters */}
          <div className="grid gap-3 sm:grid-cols-3">
            <Meter icon={<HardDrive className="size-4" />} label="Disk usage"
              value={`${fmtMb(account.diskUsedMb)} / ${fmtMb(account.diskLimitMb)}`} percent={diskPct} tone="sky" />
            <Meter icon={<Gauge className="size-4" />} label="Bandwidth (this month)"
              value={`${fmtMb(account.bwUsedMb)} / ${fmtMb(account.bwLimitMb)}`} percent={bwPct} tone="violet" />
            <Meter icon={<Boxes className="size-4" />} label="Inodes (files)"
              value={`${account.inodesUsed?.toLocaleString() ?? "—"} / ${account.inodesLimit?.toLocaleString() ?? "Unlimited"}`} percent={inodePct} tone="emerald" />
          </div>

          {/* Quick launch */}
          <div className="rounded-2xl border border-hairline bg-white p-5">
            <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
              <Wrench className="size-4 text-brand" /> Quick launch
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {SHORTCUTS.map((s) => (
                <button key={s.label} onClick={() => openCpanel(s.goto, s.label)} disabled={ssoBusy === s.label}
                  className="group flex flex-col items-start gap-2 rounded-xl border border-hairline bg-white p-3 text-left transition-all hover:-translate-y-0.5 hover:border-brand hover:shadow-md disabled:opacity-60">
                  <span className="grid size-8 place-items-center rounded-lg bg-brand/10 text-brand">
                    {ssoBusy === s.label ? <Loader2 className="size-4 animate-spin" /> : s.icon}
                  </span>
                  <span className="text-xs font-bold text-brand-dark group-hover:text-brand">{s.label}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-ink-mute">Opens cPanel in a new tab with a secure single sign-on session — no password needed.</p>
          </div>

          {/* Live tools — data pulled straight from the server API */}
          <LiveTools orderId={orderId} onOpen={openCpanel} />


          {/* Account details */}
          <div className="rounded-2xl border border-hairline bg-white p-5">
            <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
              <Server className="size-4 text-brand" /> Account details
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="cPanel user" value={account.user} mono />
              <Detail label="Primary domain" value={account.domain} mono />
              <Detail label="Hosting package" value={account.plan || "—"} />
              <Detail label="Server IP" value={account.ip || "—"} mono />
              <Detail label="Contact email" value={account.email || "—"} />
              <Detail label="Created" value={account.startDate || "—"} />
              <Detail label="Shell access" value={account.shell?.includes("noshell") ? "Disabled" : account.shell || "—"} />
              <Detail label="Backups" value={account.backup ? "Enabled" : "Standard"} />
              <Detail label="Hourly email limit" value={account.maxEmailPerHour ?? "Default"} />
            </div>
          </div>

          {/* Resource allowances */}
          <div className="rounded-2xl border border-hairline bg-white p-5">
            <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
              <KeyRound className="size-4 text-brand" /> Allowances
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <Allow label="Addon domains" value={account.maxAddons} />
              <Allow label="Subdomains" value={account.maxSub} />
              <Allow label="Parked domains" value={account.maxParked} />
              <Allow label="Databases" value={account.maxSql} />
              <Allow label="Email accounts" value={account.maxPop} />
              <Allow label="FTP accounts" value={account.maxFtp} />
            </div>
          </div>

          {account.suspended && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <div className="font-bold">This account is currently suspended.</div>
              {account.suspendReason && <div className="mt-0.5 text-rose-800/90">Reason: {account.suspendReason}</div>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Meter({ icon, label, value, percent, tone }: { icon: React.ReactNode; label: string; value: string; percent: number | null; tone: "sky" | "violet" | "emerald" }) {
  const bar = tone === "sky" ? "bg-sky-500" : tone === "violet" ? "bg-violet-500" : "bg-emerald-500";
  const soft = tone === "sky" ? "bg-sky-100 text-sky-700" : tone === "violet" ? "bg-violet-100 text-violet-700" : "bg-emerald-100 text-emerald-700";
  const danger = percent !== null && percent >= 90;
  return (
    <div className="rounded-2xl border border-hairline bg-white p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-ink-mute">
          <span className={`grid size-6 place-items-center rounded-md ${soft}`}>{icon}</span> {label}
        </div>
        {percent !== null && <span className={`text-xs font-extrabold ${danger ? "text-rose-600" : "text-brand-dark"}`}>{percent}%</span>}
      </div>
      <div className="mt-2 text-sm font-bold text-brand-dark">{value}</div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted">
        <div className={`h-full rounded-full transition-all duration-500 ${danger ? "bg-rose-500" : bar}`} style={{ width: `${percent ?? 4}%` }} />
      </div>
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-hairline bg-white px-3 py-2">
      <div className="text-[10px] font-bold uppercase tracking-widest text-ink-mute">{label}</div>
      <div className={`mt-0.5 truncate text-sm text-brand-dark ${mono ? "font-mono" : "font-semibold"}`}>{value}</div>
    </div>
  );
}

function Allow({ label, value }: { label: string; value: string }) {
  const v = value === "unlimited" || value === "" ? "∞" : value;
  return (
    <div className="rounded-xl border border-hairline bg-surface-muted/40 px-3 py-2 text-center">
      <div className="text-lg font-extrabold text-brand-dark">{v}</div>
      <div className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">{label}</div>
    </div>
  );
}
