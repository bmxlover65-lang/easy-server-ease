import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Zap, Loader2, ServerCog, RefreshCw, ShieldAlert, PauseCircle, PlayCircle,
  KeyRound, Trash2, CheckCircle2, XCircle, Wifi, WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { whmHealth, whmPackages, whmProvisionOrder, whmChangePassword, whmAccountAction } from "@/lib/whm.functions";

/** Small connection pill for the admin header. */
export function WhmHealthBadge() {
  const health = useServerFn(whmHealth);
  const [state, setState] = useState<{ configured: boolean; reachable: boolean; host: string | null; version: string | null; error: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    setBusy(true);
    try { setState(await health({})); } catch { setState(null); } finally { setBusy(false); }
  };
  useEffect(() => { check(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const ok = state?.reachable;
  return (
    <button
      onClick={check}
      title={state?.error ?? (state?.host ? `WHM ${state.host} · v${state.version}` : "Check WHM link")}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
        ok ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : state?.configured ? "border-rose-200 bg-rose-50 text-rose-700"
          : "border-hairline bg-white text-ink-mute"
      }`}
    >
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : ok ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
      {busy ? "Checking WHM…" : ok ? `WHM online · ${state?.host}` : state?.configured ? "WHM unreachable" : "WHM not configured"}
    </button>
  );
}

/** Auto-provisioning + live server actions for a single order. */
export function WhmOrderTools({ orderId, domain, isActive, isCpanel, onDone }: {
  orderId: string; domain: string | null; isActive: boolean; isCpanel: boolean; onDone: () => void;
}) {
  const provision = useServerFn(whmProvisionOrder);
  const listPkgs = useServerFn(whmPackages);
  const changePw = useServerFn(whmChangePassword);
  const acctAction = useServerFn(whmAccountAction);

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [pkgs, setPkgs] = useState<{ name: string; quota?: string; bandwidth?: string }[] | null>(null);
  const [pkg, setPkg] = useState("");
  const [username, setUsername] = useState("");
  const [result, setResult] = useState<{ username: string; password: string; ip: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || pkgs) return;
    (async () => {
      try { const r = await listPkgs({}); setPkgs(r.packages); } catch (e) { setPkgs([]); setError(e instanceof Error ? e.message : "Could not load packages"); }
    })();
  }, [open, pkgs, listPkgs]);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setError(null);
    try { await fn(); onDone(); }
    catch (e) { const m = e instanceof Error ? e.message : "Failed"; setError(m); toast.error(m); }
    finally { setBusy(null); }
  }

  return (
    <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between text-sm font-bold text-sky-900">
        <span className="inline-flex items-center gap-2"><ServerCog className="size-4" /> WHM automation {isActive ? "· live server actions" : "· one-click cPanel creation"}</span>
        <span className="text-xs font-semibold text-sky-700">{open ? "Hide" : "Open"}</span>
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {!isActive && (
            <>
              <div className="grid gap-3 md:grid-cols-3">
                <label className="block">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Domain</span>
                  <div className="mt-1 truncate rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-sm text-brand-dark">{domain ?? "— no domain —"}</div>
                </label>
                <label className="block">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">cPanel username (optional)</span>
                  <input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16))}
                    placeholder="auto-generated" className="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-sm outline-none focus:border-brand" />
                </label>
                <label className="block">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">WHM package</span>
                  <select value={pkg} onChange={(e) => setPkg(e.target.value)} className="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-brand">
                    <option value="">Server default</option>
                    {(pkgs ?? []).map((p) => <option key={p.name} value={p.name}>{p.name}{p.quota ? ` · ${p.quota}MB` : ""}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-sky-900/80">Creates the account on your WHM server, saves the real credentials, activates the order and notifies the customer feed.</p>
                <button
                  onClick={() => run("provision", async () => {
                    const r = await provision({ data: { orderId, username: username || undefined, pkg: pkg || undefined } });
                    setResult({ username: r.username, password: r.password, ip: r.ip });
                    toast.success(`cPanel account ${r.username} created`);
                  })}
                  disabled={busy === "provision" || !domain}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-bold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {busy === "provision" ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />} Create cPanel & activate
                </button>
              </div>
            </>
          )}

          {isActive && isCpanel && (
            <div className="flex flex-wrap gap-2">
              <ActionBtn icon={<KeyRound className="size-4" />} label="Rotate cPanel password" busy={busy === "pw"} tone="amber"
                onClick={() => run("pw", async () => { const r = await changePw({ data: { orderId } }); toast.success(`New password: ${r.password}`); })} />
              <ActionBtn icon={<PauseCircle className="size-4" />} label="Suspend" busy={busy === "suspend"} tone="rose"
                onClick={() => { const reason = prompt("Suspension reason:") ?? "Billing"; run("suspend", async () => { await acctAction({ data: { orderId, action: "suspend", reason } }); toast.success("Account suspended"); }); }} />
              <ActionBtn icon={<PlayCircle className="size-4" />} label="Unsuspend" busy={busy === "unsuspend"} tone="emerald"
                onClick={() => run("unsuspend", async () => { await acctAction({ data: { orderId, action: "unsuspend" } }); toast.success("Account unsuspended"); })} />
              <ActionBtn icon={<Trash2 className="size-4" />} label="Terminate account" busy={busy === "terminate"} tone="rose"
                onClick={() => { if (prompt('Type TERMINATE to permanently delete this cPanel account') !== "TERMINATE") return; run("terminate", async () => { await acctAction({ data: { orderId, action: "terminate" } }); toast.success("Account terminated"); }); }} />
              <button onClick={() => onDone()} className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-2 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand">
                <RefreshCw className="size-3.5" /> Refresh
              </button>
            </div>
          )}

          {isActive && !isCpanel && (
            <p className="text-xs text-sky-900/80">This service is not a cPanel account — WHM actions are unavailable.</p>
          )}

          {result && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <div className="flex items-center gap-1.5 font-bold"><CheckCircle2 className="size-4" /> Account created</div>
              <div className="mt-1 font-mono">user: {result.username}</div>
              <div className="font-mono">pass: {result.password}</div>
              <div className="font-mono">ip: {result.ip}</div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <ShieldAlert className="mt-0.5 size-4" /> <span>{error}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ActionBtn({ icon, label, onClick, busy, tone }: { icon: React.ReactNode; label: string; onClick: () => void; busy: boolean; tone: "amber" | "rose" | "emerald" }) {
  const cls = tone === "amber" ? "border-amber-300 text-amber-800 hover:bg-amber-50"
    : tone === "rose" ? "border-rose-300 text-rose-700 hover:bg-rose-50"
    : "border-emerald-300 text-emerald-700 hover:bg-emerald-50";
  return (
    <button onClick={onClick} disabled={busy} className={`inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-bold disabled:opacity-50 ${cls}`}>
      {busy ? <Loader2 className="size-4 animate-spin" /> : icon} {label}
    </button>
  );
}

export { XCircle };
