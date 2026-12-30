import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";
import { supabase } from "@/integrations/supabase/client";
import { adminSaveSetting } from "@/lib/admin.functions";
import { adminListTopups, adminReviewTopup, type AdminTopup } from "@/lib/wallet.functions";
import { DEFAULT_USDT_RATE_INR, rateFromSetting, USDT_BEP20_ADDRESS, WALLET_SETTINGS_KEY } from "@/lib/wallet";
import { inr } from "@/lib/plans";
import { Check, ExternalLink, Loader2, Save, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/wallet")({
  head: () => ({ meta: [{ title: "Wallet top-ups · Admin — HyperHost" }, { name: "robots", content: "noindex" }] }),
  component: AdminWallet,
});

type Tab = "pending" | "approved" | "rejected";
const TABS: { id: Tab; label: string }[] = [
  { id: "pending", label: "To verify" }, { id: "approved", label: "Credited" }, { id: "rejected", label: "Rejected" },
];

function AdminWallet() {
  const list = useServerFn(adminListTopups);
  const review = useServerFn(adminReviewTopup);
  const saveSetting = useServerFn(adminSaveSetting);
  const [tab, setTab] = useState<Tab>("pending");
  const [rows, setRows] = useState<AdminTopup[] | null>(null);
  const [rate, setRate] = useState(String(DEFAULT_USDT_RATE_INR));
  const [savingRate, setSavingRate] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [credit, setCredit] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Record<string, string>>({});

  const load = useCallback(async (t: Tab) => {
    setRows(null);
    try { setRows(await list({ data: { status: t } })); }
    catch (err) { setRows([]); toast.error(err instanceof Error ? err.message : "Could not load top-ups"); }
  }, [list]);

  useEffect(() => { void load(tab); }, [tab, load]);
  useEffect(() => {
    supabase.from("site_settings").select("value").eq("key", WALLET_SETTINGS_KEY).maybeSingle()
      .then(({ data }) => setRate(String(rateFromSetting(data?.value))));
  }, []);

  async function saveRate() {
    const n = Number(rate);
    if (!Number.isFinite(n) || n <= 0) { toast.error("Enter a valid rate"); return; }
    setSavingRate(true);
    try {
      await saveSetting({ data: { key: WALLET_SETTINGS_KEY, value: { usdtRateInr: n } } });
      toast.success(`Rate saved: 1 USDT = ₹${n}`);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not save the rate"); }
    finally { setSavingRate(false); }
  }

  async function act(t: AdminTopup, action: "approve" | "reject") {
    const amountInr = Math.round(Number(credit[t.id] ?? t.amountInr));
    if (action === "approve" && (!Number.isFinite(amountInr) || amountInr < 1)) { toast.error("Enter the rupee amount to credit"); return; }
    setBusyId(t.id);
    try {
      const n = note[t.id]?.trim();
      await review({ data: { topupId: t.id, action, ...(action === "approve" ? { amountInr } : {}), ...(n ? { note: n } : {}) } });
      toast.success(action === "approve" ? `${inr(amountInr)} credited to ${t.email}` : "Top-up rejected");
      await load(tab);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Action failed"); }
    finally { setBusyId(null); }
  }

  return (
    <AdminShell title="Wallet top-ups" subtitle="Check USDT payments and add credit to customer wallets" capability="operations">
      <div className="rounded-2xl border border-hairline bg-white p-5 shadow-sm">
        <div className="text-xs font-bold uppercase tracking-wide text-ink-mute">USDT (BEP20) receiving address</div>
        <code className="mt-1 block break-all font-mono text-xs text-ink">{USDT_BEP20_ADDRESS}</code>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-ink-mute">Credit per 1 USDT (₹)</span>
            <input value={rate} onChange={(e) => setRate(e.target.value)} type="number" min="1" step="0.01"
              className="mt-1.5 w-36 rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-hidden focus:border-brand focus:ring-2 focus:ring-brand/20" />
          </label>
          <button type="button" onClick={saveRate} disabled={savingRate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand disabled:opacity-60">
            {savingRate ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save rate
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="Top-up status" className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`max-md:min-h-10 max-md:px-3.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${tab === t.id ? "bg-brand text-white" : "border border-hairline bg-white text-ink-soft hover:border-brand"}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-4">
        {rows === null && <div className="rounded-2xl border border-hairline bg-white p-8 text-center text-sm text-ink-mute"><Loader2 className="mx-auto size-5 animate-spin text-brand" /></div>}
        {rows?.length === 0 && <div className="rounded-2xl border border-hairline bg-white p-8 text-center text-sm text-ink-mute">No top-ups here.</div>}
        {rows?.map((t) => (
          <article key={t.id} className="rounded-2xl border border-hairline bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row">
              {t.screenshotUrl ? (
                <a href={t.screenshotUrl} target="_blank" rel="noopener noreferrer" className="shrink-0" aria-label="Open payment screenshot">
                  <img src={t.screenshotUrl} alt={`Payment screenshot from ${t.email}`} loading="lazy" className="h-40 w-32 rounded-lg border border-hairline object-cover" />
                </a>
              ) : (
                <div className="grid h-40 w-32 shrink-0 place-items-center rounded-lg border border-hairline bg-surface-muted text-xs text-ink-mute">No screenshot</div>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-extrabold text-brand-dark">{t.name || t.email}</div>
                <div className="truncate text-xs text-ink-mute">{t.email} · {new Date(t.createdAt).toLocaleString("en-IN")}</div>
                <div className="mt-2 text-sm text-ink">
                  <strong>{t.amountUsdt} USDT</strong> ({t.network}) at ₹{t.rateInr} = <strong>{inr(t.amountInr)}</strong>
                </div>
                <a href={`https://bscscan.com/tx/${t.txHash}`} target="_blank" rel="noopener noreferrer"
                  className="mt-1 inline-flex max-w-full items-center gap-1 font-mono text-[11px] text-brand hover:underline">
                  <span className="truncate">{t.txHash}</span> <ExternalLink className="size-3 shrink-0" />
                </a>
                {t.adminNote && <div className="mt-1 text-xs text-ink-soft">Note: {t.adminNote}</div>}

                {t.status === "pending" && (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-ink-mute">Credit (₹)</span>
                      <input type="number" min="1" value={credit[t.id] ?? String(t.amountInr)}
                        onChange={(e) => setCredit((c) => ({ ...c, [t.id]: e.target.value }))}
                        className="mt-1 w-28 rounded-lg border border-hairline px-3 py-2 text-sm outline-hidden focus:border-brand" />
                    </label>
                    <label className="block min-w-0 flex-1">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-ink-mute">Note (optional)</span>
                      <input value={note[t.id] ?? ""} onChange={(e) => setNote((c) => ({ ...c, [t.id]: e.target.value }))} maxLength={300}
                        className="mt-1 w-full rounded-lg border border-hairline px-3 py-2 text-sm outline-hidden focus:border-brand" />
                    </label>
                    <button type="button" disabled={busyId === t.id} onClick={() => act(t, "approve")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60">
                      {busyId === t.id ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Approve & credit
                    </button>
                    <button type="button" disabled={busyId === t.id} onClick={() => act(t, "reject")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-60">
                      <X className="size-4" /> Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </AdminShell>
  );
}
