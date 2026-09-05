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
      <Link to="/admin" className="inline-flex items-center gap-1 text-xs font-bold text-ink-mute hover:text-brand"><ArrowLeft className="size-3" /> Admin</Link>
      <h1 className="mt-1 flex items-center gap-2 text-3xl font-extrabold text-brand-dark">
        <ServerCog className="size-7 text-brand" /> WHM server connection
      </h1>
      <p className="mt-1 text-sm text-ink-mute">
        These details power one-click cPanel provisioning, live account stats and the customer control panel.
      </p>

      {err && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{err}</div>}
      {msg && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="rounded-2xl border border-hairline bg-white p-5">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
            <PlugZap className="size-4 text-brand" /> Connection
            {source && (
              <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                loaded from {source === "database" ? "this panel" : "project secrets"}
              </span>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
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

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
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
