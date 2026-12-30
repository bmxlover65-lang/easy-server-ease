import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AdminShell } from "@/components/admin-shell";
import { supabase } from "@/integrations/supabase/client";
import { whmGetConfig, whmSaveConfig, whmTestConnection } from "@/lib/whm.functions";
import { shulkerGetConfig, shulkerSaveConfig, shulkerTestConnection, shulkerGetPricing, shulkerSavePricing } from "@/lib/shulker.functions";
import {
  ShieldCheck, ArrowLeft, ServerCog, Save, Loader2, PlugZap, CheckCircle2,
  XCircle, KeyRound, Globe2, Hash, User as UserIcon, Info,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/whm")({
  head: () => ({
    meta: [
      { title: "WHM server connection · Admin — HyperHost" },
      { name: "description", content: "Configure the WHM hostname, port and API token used for one-click cPanel provisioning, and test the connection live." },
    ],
  }),
  component: WhmAdmin,
});

type TestResult = {
  ok: boolean; host: string | null; hostname: string | null; version: string | null;
  accounts: number | null; latencyMs?: number; error: string | null;
};

function WhmAdmin() {
  const getCfg = useServerFn(whmGetConfig);
  const saveCfg = useServerFn(whmSaveConfig);
  const testCfg = useServerFn(whmTestConnection);

  const [host, setHost] = useState("");
  const [port, setPort] = useState("2087");
  const [user, setUser] = useState("root");
  const [token, setToken] = useState("");
  const [tokenMask, setTokenMask] = useState("");
  const [source, setSource] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [test, setTest] = useState<TestResult | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const c = await getCfg({});
        setHost(c.host); setPort(c.port); setUser(c.user);
        setTokenMask(c.tokenMask); setSource(c.source);
      } catch (e) { setErr(e instanceof Error ? e.message : "Could not load settings"); }
    })();
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  async function onSave() {
    setBusy("save"); setErr(null); setMsg(null);
    try {
      await saveCfg({ data: { host, port, user, token: token || undefined } });
      setToken("");
      const c = await getCfg({});
      setTokenMask(c.tokenMask); setSource(c.source);
      setMsg("Connection saved. Run a test to confirm the server answers.");
    } catch (e) { setErr(e instanceof Error ? e.message : "Save failed"); }
    finally { setBusy(null); }
  }

  async function onTest() {
    setBusy("test"); setErr(null); setMsg(null); setTest(null);
    try {
      const r = await testCfg({ data: { host, port, user, token: token || undefined } });
      setTest(r as TestResult);
    } catch (e) { setErr(e instanceof Error ? e.message : "Test failed"); }
    finally { setBusy(null); }
  }

  return (
    <Frame>
      <Link to="/admin" className="inline-flex items-center gap-1 text-xs font-bold text-ink-mute hover:text-brand max-md:min-h-11"><ArrowLeft className="size-3" /> Admin</Link>
      <h1 className="mt-1 flex items-center gap-2 text-3xl font-extrabold text-brand-dark">
        <ServerCog className="size-7 text-brand" /> WHM server connection
      </h1>
      <p className="mt-1 text-sm text-ink-mute">
        These details power one-click cPanel provisioning, live account stats and the customer control panel.
      </p>

      {err && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{err}</div>}
      {msg && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="rounded-2xl border border-hairline bg-white p-5">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
            <PlugZap className="size-4 text-brand" /> Connection
            {source && (
              <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                loaded from {source === "database" ? "this panel" : "project secrets"}
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <F label="WHM hostname or IP" icon={<Globe2 className="size-3.5" />} full>
              <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="server.webs-x.xyz" className={inp} />
            </F>
            <F label="Port" icon={<Hash className="size-3.5" />}>
              <input value={port} onChange={(e) => setPort(e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="2087" className={inp} />
            </F>
            <F label="WHM user" icon={<UserIcon className="size-3.5" />}>
              <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="root" className={inp} />
            </F>
            <F label="API token" icon={<KeyRound className="size-3.5" />} full>
              <input
                value={token}
                onChange={(e) => setToken(e.target.value.trim())}
                type="password"
                placeholder={tokenMask ? `Saved: ${tokenMask} — leave blank to keep it` : "Paste the WHM API token"}
                className={inp}
                autoComplete="off"
              />
            </F>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={onSave} disabled={busy !== null || !host}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-dark px-4 py-3 text-sm font-bold text-white hover:bg-brand disabled:opacity-50">
              {busy === "save" ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save connection
            </button>
            <button onClick={onTest} disabled={busy !== null || !host}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-brand/30 bg-white px-4 py-3 text-sm font-bold text-brand hover:bg-brand/5 disabled:opacity-50">
              {busy === "test" ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />} Test connection
            </button>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-hairline bg-surface-muted/40 p-3 text-[11px] text-ink-mute">
            <Info className="mt-0.5 size-3.5 shrink-0 text-brand" />
            <span>
              Create the token in WHM → Development → Manage API Tokens. The token is stored privately and is
              never shown again after saving — only a masked preview. Port 2087 is the standard WHM SSL port.
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-white p-5">
          <div className="text-[11px] font-bold uppercase tracking-widest text-ink-mute">Connection health</div>

          {!test && (
            <div className="mt-4 rounded-xl border border-dashed border-hairline p-8 text-center text-xs text-ink-mute">
              Run a test to see the live server version, hostname and account count.
            </div>
          )}

          {test && (
            <div className={`mt-4 rounded-xl border p-4 ${test.ok ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}>
              <div className={`flex items-center gap-2 text-sm font-extrabold ${test.ok ? "text-emerald-800" : "text-rose-800"}`}>
                {test.ok ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                {test.ok ? "Server reachable" : "Could not reach the server"}
              </div>
              {test.ok ? (
                <dl className="mt-3 space-y-1.5 text-xs text-emerald-900">
                  <Row k="Endpoint" v={`${test.host}:${port}`} />
                  <Row k="Reported hostname" v={test.hostname ?? "—"} />
                  <Row k="cPanel/WHM version" v={test.version ?? "—"} />
                  <Row k="Accounts on server" v={test.accounts === null ? "—" : String(test.accounts)} />
                  <Row k="Round-trip" v={test.latencyMs ? `${test.latencyMs} ms` : "—"} />
                </dl>
              ) : (
                <p className="mt-2 break-words text-xs text-rose-800">{test.error}</p>
              )}
            </div>
          )}

          <ul className="mt-4 space-y-2 text-[11px] text-ink-mute">
            <li>• Check the hostname resolves and port {port} is open to outbound traffic.</li>
            <li>• The token must belong to the WHM user above and have account-management privileges.</li>
            <li>• A saved connection here overrides the project secrets.</li>
          </ul>
        </div>
      </div>

      <ShulkerSettings />
      <ResellerPricingSettings />
    </Frame>
  );
}

type ShulkerTest = { ok: boolean; services: number | null; regions?: string[]; walletInr: number | null; latencyMs?: number; error: string | null };

function ShulkerSettings() {
  const getCfg = useServerFn(shulkerGetConfig);
  const saveCfg = useServerFn(shulkerSaveConfig);
  const testCfg = useServerFn(shulkerTestConnection);

  const [token, setToken] = useState("");
  const [tokenMask, setTokenMask] = useState("");
  const [source, setSource] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [test, setTest] = useState<ShulkerTest | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const c = await getCfg({});
        setTokenMask(c.tokenMask); setSource(c.source);
      } catch (e) { setErr(e instanceof Error ? e.message : "Could not load Shulker settings"); }
    })();
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  async function onSave() {
    setBusy("save"); setErr(null); setMsg(null);
    try {
      await saveCfg({ data: { token: token || undefined } });
      setToken("");
      const c = await getCfg({});
      setTokenMask(c.tokenMask); setSource(c.source);
      setMsg("Shulker token saved. Run a test to confirm it answers.");
    } catch (e) { setErr(e instanceof Error ? e.message : "Save failed"); }
    finally { setBusy(null); }
  }

  async function onTest() {
    setBusy("test"); setErr(null); setMsg(null); setTest(null);
    try { setTest((await testCfg({ data: { token: token || undefined } })) as ShulkerTest); }
    catch (e) { setErr(e instanceof Error ? e.message : "Test failed"); }
    finally { setBusy(null); }
  }

  return (
    <div className="mt-8 rounded-2xl border border-violet-200 bg-violet-50/40 p-5">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-violet-800">
        <KeyRound className="size-4" /> Shulker VPS reseller
        {source && (
          <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700">
            loaded from {source === "database" ? "this panel" : "project secrets"}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-violet-900/70">
        Powers one-click VPS creation on shulker.in (billed from your Purple Wallet). The token is in your Shulker Reseller Dashboard.
      </p>

      {err && <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{err}</div>}
      {msg && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto]">
        <input
          value={token}
          onChange={(e) => setToken(e.target.value.trim())}
          type="password"
          placeholder={tokenMask ? `Saved: ${tokenMask} — leave blank to keep it` : "Paste the reseller token"}
          className={inp}
          autoComplete="off"
        />
        <button onClick={onSave} disabled={busy !== null || (!token && !tokenMask)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-50">
          {busy === "save" ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save token
        </button>
        <button onClick={onTest} disabled={busy !== null || (!token && !tokenMask)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-300 bg-white px-4 py-2.5 text-sm font-bold text-violet-700 hover:bg-violet-50 disabled:opacity-50">
          {busy === "test" ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />} Test
        </button>
      </div>

      {test && (
        <div className={`mt-4 rounded-xl border p-4 ${test.ok ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}>
          <div className={`flex items-center gap-2 text-sm font-extrabold ${test.ok ? "text-emerald-800" : "text-rose-800"}`}>
            {test.ok ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
            {test.ok ? "Shulker reachable" : "Could not reach Shulker"}
          </div>
          {test.ok ? (
            <dl className="mt-3 space-y-1.5 text-xs text-emerald-900">
              <Row k="Services on account" v={test.services === null ? "—" : String(test.services)} />
              <Row k="Regions in stock" v={test.regions?.length ? test.regions.join(", ") : "—"} />
              <Row k="Round-trip" v={test.latencyMs ? `${test.latencyMs} ms` : "—"} />
            </dl>
          ) : (
            <p className="mt-2 break-words text-xs text-rose-800">{test.error}</p>
          )}
        </div>
      )}
    </div>
  );
}

type PricingState = {
  marginInr: number; gstInr: number; gatewayInr: number;
  defaultTier: "eco" | "std" | "perf" | "pwr"; defaultRegion: string; defaultOs: string;
  autoProvisionOnApprove: boolean;
};

function ResellerPricingSettings() {
  const getPricing = useServerFn(shulkerGetPricing);
  const savePricing = useServerFn(shulkerSavePricing);

  const [p, setP] = useState<PricingState | null>(null);
  const [rates, setRates] = useState<Record<string, { ram_price_gb: number; cpu_price_core: number; disk_price_gb: number }>>({});
  const [tierIds, setTierIds] = useState<string[]>([]);
  const [plans, setPlans] = useState<Array<{
    id: string; name: string; vcpu: number; ramGb: number; diskGb: number; priceInr: number;
    tier: string; costInr: number | null; profitInr: number | null; suggestedInr: number | null;
    bestTier: string | null;
    byTier: Array<{ tier: string; costInr: number; profitInr: number; ok: boolean; suggestedInr: number }>;
  }>>([]);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    try {
      const r = await getPricing({});
      setP(r.pricing as PricingState);
      setRates(r.rates as any);
      setPlans(r.planCosts as any);
      setTierIds((r as any).tierIds ?? Object.keys(r.rates ?? {}));

      if (r.ratesError) setErr(r.ratesError);
    } catch (e) { setErr(e instanceof Error ? e.message : "Could not load reseller pricing"); }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function onSave() {
    if (!p) return;
    setBusy(true); setErr(null); setMsg(null);
    try {
      await savePricing({ data: p });
      setMsg("Reseller rates saved. New approvals use these settings.");
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : "Save failed"); }
    finally { setBusy(false); }
  }

  if (!p) return null;
  const rate = rates[p.defaultTier];

  return (
    <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-emerald-800">
        <KeyRound className="size-4" /> Reseller rates, margin & fees
      </div>
      <p className="mt-1 text-xs text-emerald-900/70">
        Live per-core / per-GB rates come from the reseller API. Every plan is ordered exactly at its own spec, and the
        suggested price is simply <b>reseller cost + your minimum profit</b> (rounded up to ₹10). Anything above that is extra profit.
      </p>

      {err && <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{err}</div>}
      {msg && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}

      {tierIds.length > 0 && (
        <div className="mt-4 scroll-x-hint overflow-x-auto rounded-xl border border-emerald-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-emerald-50 text-[10px] uppercase tracking-wide text-emerald-800">
              <tr><th className="p-2">Tier</th><th className="p-2">Per CPU core</th><th className="p-2">Per GB RAM</th><th className="p-2">Per GB disk</th></tr>
            </thead>
            <tbody>
              {tierIds.map((t) => (
                <tr key={t} className={`border-t border-emerald-100 ${t === p.defaultTier ? "bg-emerald-50/60 font-semibold" : ""}`}>
                  <td className="p-2 uppercase">{t}{t === p.defaultTier ? " · default" : ""}</td>
                  <td className="p-2 font-mono">₹{rates[t]?.cpu_price_core}/mo</td>
                  <td className="p-2 font-mono">₹{rates[t]?.ram_price_gb}/mo</td>
                  <td className="p-2 font-mono">₹{rates[t]?.disk_price_gb}/mo</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}



      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <F label="Profit margin (₹ / order)">
          <input type="number" className={inp} value={p.marginInr} onChange={(e) => setP({ ...p, marginInr: Number(e.target.value) })} />
        </F>
        <F label="GST charged (₹)">
          <input type="number" className={inp} value={p.gstInr} onChange={(e) => setP({ ...p, gstInr: Number(e.target.value) })} />
        </F>
        <F label="Gateway fee (₹)">
          <input type="number" className={inp} value={p.gatewayInr} onChange={(e) => setP({ ...p, gatewayInr: Number(e.target.value) })} />
        </F>
        <F label="Default tier">
          <select className={inp} value={p.defaultTier} onChange={(e) => setP({ ...p, defaultTier: e.target.value as PricingState["defaultTier"] })}>
            <option value="eco">Eco</option><option value="std">Standard</option>
            <option value="perf">Performance</option><option value="pwr">Power</option>
          </select>
        </F>
        <F label="Default region">
          <input className={inp} value={p.defaultRegion} onChange={(e) => setP({ ...p, defaultRegion: e.target.value })} />
        </F>
        <F label="Default OS image">
          <input className={inp} value={p.defaultOs} onChange={(e) => setP({ ...p, defaultOs: e.target.value })} />
        </F>
      </div>

      <label className="mt-4 flex items-center gap-2 text-sm font-semibold text-emerald-900">
        <input type="checkbox" checked={p.autoProvisionOnApprove}
          onChange={(e) => setP({ ...p, autoProvisionOnApprove: e.target.checked })} />
        Build the VPS automatically when I approve a paid VPS order
      </label>

      <button onClick={onSave} disabled={busy}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save reseller settings
      </button>

      {plans.length > 0 && (
        <>
          <div className="mt-6 text-[11px] font-bold uppercase tracking-widest text-emerald-800">
            Plan economics — profit on every tier
          </div>
          <p className="mt-1 text-xs text-emerald-900/70">
            Green = profit is ₹{p.marginInr} or more on that tier, red = below your minimum. “Build on” is the strongest tier
            you can still deliver at today’s selling price while keeping the minimum profit.
          </p>
          <div className="mt-3 scroll-x-hint overflow-x-auto rounded-xl border border-emerald-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-emerald-50 text-[10px] uppercase tracking-wide text-emerald-800">
                <tr>
                  <th className="p-2">Plan</th>
                  <th className="p-2">Specs</th>
                  <th className="p-2">Selling</th>
                  {tierIds.map((t) => <th key={t} className="p-2">{t} cost / profit</th>)}
                  <th className="p-2">Build on</th>
                  <th className="p-2">Suggested ({p.defaultTier})</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((r) => (
                  <tr key={r.id} className="border-t border-emerald-100 align-top">
                    <td className="p-2 font-semibold">{r.name}</td>
                    <td className="p-2 text-ink-mute">{r.vcpu}C · {r.ramGb}G · {r.diskGb}GB</td>
                    <td className="p-2 font-mono">₹{r.priceInr}</td>
                    {tierIds.map((t) => {
                      const b = r.byTier.find((x) => x.tier === t);
                      return (
                        <td key={t} className="p-2 font-mono">
                          {!b ? "—" : (
                            <>
                              <span className="text-ink-mute">₹{Math.round(b.costInr)}</span>{" "}
                              <span className={b.ok ? "font-bold text-emerald-700" : "font-bold text-rose-600"}>
                                {b.profitInr >= 0 ? "+" : "−"}₹{Math.abs(b.profitInr)}
                              </span>
                              {!b.ok && <div className="text-[10px] text-rose-600">need ₹{b.suggestedInr}</div>}
                            </>
                          )}
                        </td>
                      );
                    })}
                    <td className="p-2 font-mono uppercase">{r.bestTier ?? <span className="text-rose-600">raise price</span>}</td>
                    <td className="p-2 font-mono">{r.suggestedInr === null ? "—" : `₹${r.suggestedInr}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="opacity-70">{k}</dt>
      <dd className="truncate font-mono font-bold">{v}</dd>
    </div>
  );
}

const inp = "w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function F({ label, icon, full, children }: { label: string; icon?: React.ReactNode; full?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-mute">{icon}{label}</span>
      {children}
    </label>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell title="WHM server" subtitle="Hostname, API token and one-click cPanel provisioning" capability="whm">
      <div className="max-w-4xl">{children}</div>
    </AdminShell>
  );
}
