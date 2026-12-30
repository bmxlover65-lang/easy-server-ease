import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Zap, Loader2, Rocket, RefreshCw, ShieldAlert, PauseCircle, PlayCircle,
  KeyRound, CheckCircle2, Wifi, WifiOff, XCircle, CircleDashed, Settings2, RotateCw, Power, Square, Link2,
} from "lucide-react";
import { toast } from "sonner";
import {
  shulkerHealth, shulkerProvisionOrder, shulkerAdoptOrder, shulkerVmAction, shulkerSyncIp, SHULKER_TIERS,
} from "@/lib/shulker.functions";


type Step = { key: string; label: string; status: "ok" | "failed" | "skipped" | "pending"; detail?: string | null; ms?: number };

/** Small connection pill for the admin header. */
export function ShulkerHealthBadge() {
  const health = useServerFn(shulkerHealth);
  const [state, setState] = useState<{ configured: boolean; reachable: boolean; error: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    setBusy(true);
    try { setState(await health({})); } catch { setState(null); } finally { setBusy(false); }
  };
  useEffect(() => { check(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const ok = state?.reachable;
  return (
    <span className="inline-flex items-center gap-1">
      <button
        onClick={check}
        title={state?.error ?? "Check Shulker link"}
        className={`max-md:min-h-10 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
          ok ? "border-violet-200 bg-violet-50 text-violet-700"
            : state?.configured ? "border-rose-200 bg-rose-50 text-rose-700"
            : "border-hairline bg-white text-ink-mute"
        }`}
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : ok ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
        {busy ? "Checking Shulker…" : ok ? "Shulker online" : state?.configured ? "Shulker unreachable" : "Shulker not configured"}
      </button>
      <Link
        to="/admin/whm"
        title="Shulker reseller settings"
        className="max-md:min-h-10 inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-2.5 py-1.5 text-xs font-bold text-ink-mute hover:border-brand hover:text-brand"
      >
        <Settings2 className="size-3.5" />
      </Link>
    </span>
  );
}

/** Auto-provisioning + live VM actions for a single VPS order. */
export function ShulkerOrderTools({ orderId, hostname, os, isActive, hasService, onDone }: {
  orderId: string; hostname: string | null; os: string | null; isActive: boolean; hasService: boolean; onDone: () => void;
}) {
  const provision = useServerFn(shulkerProvisionOrder);
  const adopt = useServerFn(shulkerAdoptOrder);
  const vmAction = useServerFn(shulkerVmAction);
  const syncIp = useServerFn(shulkerSyncIp);


  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [tier, setTier] = useState<"eco" | "std" | "perf" | "pwr">("std");
  const [region, setRegion] = useState("");
  const [osImage, setOsImage] = useState(os ?? "");
  const [host, setHost] = useState(hostname ?? "");
  const [result, setResult] = useState<{ ip: string; password: string; serviceId: string } | null>(null);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [failure, setFailure] = useState<{ step: string; reason: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [adoptId, setAdoptId] = useState("");
  const [manualIp, setManualIp] = useState("");

  async function doSyncIp() {
    setBusy("ip"); setError(null);
    try {
      const r = await syncIp({ data: { orderId, manualIp: manualIp || undefined } });
      setResult({ ip: r.ip, password: r.password || "(kept existing password)", serviceId: r.serviceId });
      if (r.isPublic) toast.success(`Public IP updated — ${r.ip}`);
      else toast.warning(`Still an internal IP (${r.ip}). Attach a public IP from the Shulker panel, then sync again.`);
      onDone();
    } catch (e) {
      const m = e instanceof Error ? e.message : "IP sync failed";
      setError(m); toast.error(m);
    } finally { setBusy(null); }
  }


  async function doAdopt() {
    setBusy("adopt"); setError(null); setFailure(null); setResult(null);
    try {
      const r = await adopt({ data: { orderId, serviceId: adoptId || undefined } });
      if (r.ok) {
        setResult({ ip: r.ip, password: r.password, serviceId: r.serviceId });
        toast.success(`Existing VPS linked — ${r.ip}`);
        onDone();
      } else {
        setFailure({ step: r.failedStep ?? "unknown", reason: r.error ?? "Unknown error" });
        toast.error(r.error ?? "Linking failed");
      }
    } catch (e) {
      const m = e instanceof Error ? e.message : "Linking failed";
      setFailure({ step: "unknown", reason: m });
      toast.error(m);
    } finally { setBusy(null); }
  }

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setError(null);
    try { await fn(); onDone(); }
    catch (e) { const m = e instanceof Error ? e.message : "Failed"; setError(m); toast.error(m); }
    finally { setBusy(null); }
  }

  const PENDING: Step[] = [
    { key: "config", label: "Reading Shulker connection", status: "pending" },
    { key: "reach", label: "Contacting shulker.in", status: "pending" },
    { key: "order", label: "Loading order & billing details", status: "pending" },
    { key: "validate", label: "Validating VPS parameters", status: "pending" },
    { key: "create", label: "Creating the VPS", status: "pending" },
    { key: "details", label: "Fetching assigned IP & login details", status: "pending" },
    { key: "credentials", label: "Saving customer credentials", status: "pending" },
    { key: "activate", label: "Activating the order", status: "pending" },
    { key: "notify", label: "Logging & notifying", status: "pending" },
  ];

  async function doProvision() {
    setBusy("provision"); setError(null); setFailure(null); setResult(null);
    setSteps(PENDING);
    setAttempt((a) => a + 1);
    try {
      const r = await provision({ data: {
        orderId, tier,
        region: region || undefined,
        osImage: osImage || undefined,
        hostname: host || undefined,
      } });
      const returned = (r.steps ?? []) as Step[];
      setSteps(PENDING.map((p) => returned.find((s) => s.key === p.key) ?? p));
      if (r.ok) {
        setResult({ ip: r.ip, password: r.password, serviceId: r.serviceId });
        toast.success(`VPS created — ${r.ip}`);
        onDone();
      } else {
        setFailure({ step: r.failedStep ?? "unknown", reason: r.error ?? "Unknown error" });
        toast.error(r.error ?? "Provisioning failed");
      }
    } catch (e) {
      const m = e instanceof Error ? e.message : "Provisioning failed";
      setFailure({ step: "unknown", reason: m });
      toast.error(m);
    } finally { setBusy(null); }
  }

  return (
    <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50/60 p-4">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between text-sm font-bold text-violet-900">
        <span className="inline-flex items-center gap-2"><Rocket className="size-4" /> Shulker automation {isActive && hasService ? "· live VM actions" : "· one-click VPS creation"}</span>
        <span className="text-xs font-semibold text-violet-700">{open ? "Hide" : "Open"}</span>
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {!isActive && (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <label className="block">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Tier</span>
                  <select value={tier} onChange={(e) => setTier(e.target.value as typeof tier)} className="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-brand">
                    {SHULKER_TIERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Hostname</span>
                  <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="server.customer.com" className="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-sm outline-none focus:border-brand" />
                </label>
                <label className="block">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">OS image</span>
                  <input value={osImage} onChange={(e) => setOsImage(e.target.value)} placeholder="Ubuntu 24.04" className="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-brand" />
                </label>
                <label className="block">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Region (optional)</span>
                  <input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Provider default" className="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-brand" />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-violet-900/80">Creates the VPS on Shulker (billed from your Purple Wallet), saves root credentials, activates the order and emails the customer.</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={adoptId}
                    onChange={(e) => setAdoptId(e.target.value)}
                    placeholder="Existing service ID (optional)"
                    className="w-44 rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-xs outline-none focus:border-brand"
                  />
                  <button
                    onClick={doAdopt}
                    disabled={busy === "adopt"}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-4 py-2 text-sm font-bold text-violet-700 hover:bg-violet-100 disabled:opacity-50"
                  >
                    {busy === "adopt" ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
                    Link existing VPS
                  </button>
                  <button
                    onClick={doProvision}
                    disabled={busy === "provision"}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-50"
                  >
                    {busy === "provision" ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />}
                    {attempt > 0 && failure ? "Retry provisioning" : "Create VPS & activate"}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-white p-3">
                <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Public IP</span>
                <input
                  value={manualIp}
                  onChange={(e) => setManualIp(e.target.value)}
                  placeholder="Paste IP from Shulker panel (optional)"
                  className="w-60 rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-xs outline-none focus:border-brand"
                />
                <button
                  onClick={doSyncIp}
                  disabled={busy === "ip"}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-4 py-2 text-sm font-bold text-violet-700 hover:bg-violet-100 disabled:opacity-50"
                >
                  {busy === "ip" ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
                  Attach / sync IP
                </button>
                <span className="text-[11px] text-ink-mute">Tries the provider attach, then reads the live IP and updates the customer's credentials.</span>
              </div>


              {steps && (
                <div className="rounded-xl border border-hairline bg-white p-4">
                  <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-ink-mute">
                    <span>Provisioning timeline</span>
                    <span>Attempt {attempt}</span>
                  </div>
                  <ol className="relative space-y-0">
                    {steps.map((s, i) => {
                      const running = busy === "provision" && s.status === "pending" && steps.slice(0, i).every((p) => p.status === "ok");
                      const icon = s.status === "ok" ? <CheckCircle2 className="size-4 text-emerald-600" />
                        : s.status === "failed" ? <XCircle className="size-4 text-rose-600" />
                        : running ? <Loader2 className="size-4 animate-spin text-violet-600" />
                        : <CircleDashed className="size-4 text-slate-300" />;
                      return (
                        <li key={s.key} className="flex items-start gap-3 py-1.5">
                          <span className="relative mt-0.5">
                            {icon}
                            {i < steps.length - 1 && <span className="absolute left-1/2 top-5 h-4 w-px -translate-x-1/2 bg-slate-200" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className={`text-xs font-bold ${s.status === "failed" ? "text-rose-700" : s.status === "ok" ? "text-brand-dark" : "text-ink-mute"}`}>
                              {s.label}
                              {typeof s.ms === "number" && s.status === "ok" && <span className="ml-1.5 font-normal text-ink-mute">{s.ms} ms</span>}
                            </div>
                            {s.detail && <div className={`mt-0.5 break-words text-[11px] ${s.status === "failed" ? "text-rose-600" : "text-ink-mute"}`}>{s.detail}</div>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>

                  {failure && (
                    <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-800">
                        <ShieldAlert className="size-4" /> Stopped at “{steps.find((s) => s.key === failure.step)?.label ?? failure.step}”
                      </div>
                      <p className="mt-1 break-words text-[11px] text-rose-700">{failure.reason}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button onClick={doProvision} disabled={busy === "provision"}
                          className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50">
                          <RotateCw className="size-3.5" /> Retry
                        </button>
                        {/not configured|token|reach/i.test(failure.reason) && (
                          <Link to="/admin/whm" className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50">
                            <Settings2 className="size-3.5" /> Open server settings
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {isActive && hasService && (
            <div className="flex flex-wrap gap-2">
              <ActionBtn icon={<Power className="size-4" />} label="Start" busy={busy === "start"} tone="emerald"
                onClick={() => run("start", async () => { await vmAction({ data: { orderId, action: "start" } }); toast.success("VPS starting"); })} />
              <ActionBtn icon={<Square className="size-4" />} label="Stop" busy={busy === "stop"} tone="rose"
                onClick={() => run("stop", async () => { await vmAction({ data: { orderId, action: "stop" } }); toast.success("VPS stopping"); })} />
              <ActionBtn icon={<RotateCw className="size-4" />} label="Reboot" busy={busy === "reboot"} tone="amber"
                onClick={() => run("reboot", async () => { await vmAction({ data: { orderId, action: "reboot" } }); toast.success("VPS rebooting"); })} />
              <ActionBtn icon={<PauseCircle className="size-4" />} label="Suspend" busy={busy === "suspend"} tone="rose"
                onClick={() => run("suspend", async () => { await vmAction({ data: { orderId, action: "suspend" } }); toast.success("VPS suspended"); })} />
              <ActionBtn icon={<PlayCircle className="size-4" />} label="Resume" busy={busy === "resume"} tone="emerald"
                onClick={() => run("resume", async () => { await vmAction({ data: { orderId, action: "resume" } }); toast.success("VPS resumed"); })} />
              <ActionBtn icon={<KeyRound className="size-4" />} label="Reset root password" busy={busy === "pw"} tone="amber"
                onClick={() => run("pw", async () => { const r = await vmAction({ data: { orderId, action: "change_root_password" } }); if (r.password) toast.success(`New root password: ${r.password}`); })} />
              <button onClick={() => onDone()} className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-2 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand">
                <RefreshCw className="size-3.5" /> Refresh
              </button>
            </div>
          )}

          {isActive && !hasService && (
            <p className="text-xs text-violet-900/80">This order is active but has no Shulker service attached — it was likely provisioned manually.</p>
          )}

          {result && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <div className="flex items-center gap-1.5 font-bold"><CheckCircle2 className="size-4" /> Server login details</div>
              <div className="mt-1 font-mono">ip: {result.ip}</div>
              <div className="font-mono">username: root</div>
              <div className="font-mono">root password: {result.password}</div>
              <div className="font-mono">ssh: ssh root@{result.ip} -p 22</div>
              <div className="font-mono">service: {result.serviceId || "—"}</div>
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
