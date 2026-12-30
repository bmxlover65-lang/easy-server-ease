import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import QRCode from "qrcode";
import { toast } from "sonner";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { supabase } from "@/integrations/supabase/client";
import { submitWalletTopup } from "@/lib/wallet.functions";
import {
  creditForUsdt, isBep20TxHash, rateFromSetting, DEFAULT_USDT_RATE_INR, MAX_TOPUP_USDT, MIN_TOPUP_USDT,
  PROOF_BUCKET, USDT_BEP20_ADDRESS, WALLET_SETTINGS_KEY,
} from "@/lib/wallet";
import { inr } from "@/lib/plans";
import { AlertTriangle, ArrowLeft, Check, Clock, Copy, ImagePlus, Loader2, ShieldCheck, Wallet, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({ meta: [{ title: "Wallet & credit — HyperHost" }, { name: "robots", content: "noindex" }] }),
  component: WalletPage,
});

type Topup = {
  id: string; amount_usdt: number; amount_inr: number; rate_inr: number; tx_hash: string;
  status: string; admin_note: string | null; created_at: string;
};
type Txn = { id: string; amount_inr: number; kind: string; note: string | null; created_at: string };

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = ["image/png", "image/jpeg", "image/webp"];

function WalletPage() {
  const submit = useServerFn(submitWalletTopup);
  const fileRef = useRef<HTMLInputElement>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [rate, setRate] = useState(DEFAULT_USDT_RATE_INR);
  const [topups, setTopups] = useState<Topup[]>([]);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [qr, setQr] = useState("");
  const [amount, setAmount] = useState("");
  const [txHash, setTxHash] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const [bal, set, tu, tx] = await Promise.all([
      supabase.rpc("wallet_balance"),
      supabase.from("site_settings").select("value").eq("key", WALLET_SETTINGS_KEY).maybeSingle(),
      supabase.from("wallet_topups")
        .select("id, amount_usdt, amount_inr, rate_inr, tx_hash, status, admin_note, created_at")
        .order("created_at", { ascending: false }).order("id").limit(30),
      supabase.from("wallet_transactions")
        .select("id, amount_inr, kind, note, created_at")
        .order("created_at", { ascending: false }).order("id").limit(30),
    ]);
    setBalance(Number(bal.data ?? 0));
    setRate(rateFromSetting(set.data?.value));
    setTopups((tu.data as Topup[] | null) ?? []);
    setTxns((tx.data as Txn[] | null) ?? []);
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    QRCode.toDataURL(USDT_BEP20_ADDRESS, { width: 280, margin: 1, color: { dark: "#0f172a", light: "#ffffff" } })
      .then(setQr).catch(() => setQr(""));
  }, []);
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const usdt = Number(amount);
  const credit = creditForUsdt(usdt, rate);

  function pickFile(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!FILE_TYPES.includes(f.type)) { setError("Screenshot must be a PNG, JPG or WebP image."); return; }
    if (f.size > MAX_FILE_BYTES) { setError("Screenshot must be smaller than 5 MB."); return; }
    setFile(f);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!Number.isFinite(usdt) || usdt < MIN_TOPUP_USDT || usdt > MAX_TOPUP_USDT) {
      setError(`Enter an amount between ${MIN_TOPUP_USDT} and ${MAX_TOPUP_USDT} USDT.`); return;
    }
    const hash = txHash.trim();
    if (hash.toLowerCase() === USDT_BEP20_ADDRESS.toLowerCase() || /^0x[a-fA-F0-9]{40}$/.test(hash)) {
      setError("That is a wallet address, not the transaction hash. Open the payment in your wallet or exchange and copy the “Transaction hash / TxID” — it is longer (66 characters).");
      return;
    }
    if (!isBep20TxHash(hash)) { setError(`Enter the full transaction hash: it starts with 0x and has 66 characters (you entered ${hash.length}).`); return; }
    if (!file) { setError("Attach the payment screenshot."); return; }
    setBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error("Please sign in again.");
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${uid}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from(PROOF_BUCKET).upload(path, file, { contentType: file.type });
      if (up.error) throw new Error(`Screenshot upload failed: ${up.error.message}`);
      await submit({ data: { amountUsdt: usdt, txHash: txHash.trim(), screenshotPath: path } });
      toast.success("Top-up submitted", { description: "Credit is added after our team verifies the payment." });
      setAmount(""); setTxHash(""); setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the top-up.");
    } finally {
      setBusy(false);
    }
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(USDT_BEP20_ADDRESS);
      setCopied(true); setTimeout(() => setCopied(false), 1500);
    } catch { toast.error("Copy failed — select the address and copy it manually."); }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-soft hover:text-brand max-md:min-h-11">
          <ArrowLeft className="size-3.5" /> Back to dashboard
        </Link>

        <div className="mt-4 overflow-hidden rounded-2xl bg-linear-to-br from-brand to-brand-dark p-6 text-white shadow-xl">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/75">
            <Wallet className="size-4" aria-hidden="true" /> Wallet balance
          </div>
          <div className="mt-2 text-4xl font-extrabold" data-testid="wallet-balance">
            {balance === null ? "…" : inr(balance)}
          </div>
          <p className="mt-2 text-sm text-white/80">
            Use your balance to pay for any hosting or VPS order instantly — no waiting for payment checks.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
          <form onSubmit={onSubmit} className="rounded-2xl border border-hairline bg-white p-5 shadow-sm sm:p-6">
            <h1 className="text-xl font-extrabold text-brand-dark">Add credit with USDT (BEP20)</h1>
            <p className="mt-1 text-sm text-ink-soft">
              1 USDT = <strong className="text-brand-dark">₹{rate}</strong> credit. Send USDT, then submit the details below.
            </p>

            <div className="mt-5 flex flex-col items-center gap-4 rounded-xl border border-hairline bg-surface-muted p-4 sm:flex-row sm:items-start">
              <div className="grid size-36 shrink-0 place-items-center rounded-lg border border-hairline bg-white p-1.5">
                {qr ? <img src={qr} alt="QR code of the USDT BEP20 deposit address" className="size-full" /> : <Loader2 className="size-6 animate-spin text-brand" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wide text-ink-mute">USDT deposit address · BNB Smart Chain (BEP20)</div>
                <code className="mt-1 block break-all rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-xs text-ink" data-testid="usdt-address">
                  {USDT_BEP20_ADDRESS}
                </code>
                <button type="button" onClick={copyAddress}
                  className="max-md:min-h-10 mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-brand">
                  {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy address"}
                </button>
                <p className="mt-3 flex items-start gap-1.5 text-xs text-amber-700">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Send only USDT on the BEP20 network. Coins sent on another network cannot be recovered.
                </p>
              </div>
            </div>

            <label className="mt-5 block">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-mute">USDT amount you sent</span>
              <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" type="number"
                min={MIN_TOPUP_USDT} max={MAX_TOPUP_USDT} step="0.01" placeholder="e.g. 10" required
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-4 py-3 text-sm outline-hidden focus:border-brand focus:ring-2 focus:ring-brand/20" />
              <span className="mt-1.5 block text-xs text-ink-soft" data-testid="credit-preview">
                You will get <strong className="text-brand-dark">{inr(credit)}</strong> credit.
              </span>
            </label>

            <label className="mt-4 block">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-mute">Transaction hash (TxID)</span>
              <input value={txHash} onChange={(e) => setTxHash(e.target.value)} placeholder="0x…" required
                className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-4 py-3 font-mono text-xs outline-hidden focus:border-brand focus:ring-2 focus:ring-brand/20" />
              <span className="mt-1.5 block text-xs text-ink-mute">
                Not the wallet address. After you send USDT, open that payment in your wallet or exchange and copy “Transaction hash / TxID” (66 characters, starts with 0x).
              </span>
            </label>

            <div className="mt-4">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-mute">Payment screenshot</span>
              <input ref={fileRef} id="proof-file" type="file" accept={FILE_TYPES.join(",")} className="sr-only"
                onChange={(e) => pickFile(e.target.files?.[0])} />
              {preview ? (
                <div className="mt-1.5 flex items-center gap-3 rounded-lg border border-hairline bg-surface-muted p-2">
                  <img src={preview} alt="Selected payment screenshot" className="size-16 shrink-0 rounded-md object-cover" />
                  <span className="min-w-0 flex-1 truncate text-xs text-ink-soft">{file?.name}</span>
                  <button type="button" aria-label="Remove screenshot" onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ""; }}
                    className="shrink-0 rounded-md p-1.5 text-ink-mute hover:bg-white hover:text-red-600"><X className="size-4" /></button>
                </div>
              ) : (
                <label htmlFor="proof-file"
                  className="mt-1.5 flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border-2 border-dashed border-hairline bg-surface-muted px-4 py-6 text-center text-xs text-ink-soft hover:border-brand/50">
                  <ImagePlus className="size-5 text-brand" aria-hidden="true" />
                  <span className="font-bold text-brand-dark">Upload screenshot</span>
                  <span>PNG, JPG or WebP · up to 5 MB</span>
                </label>
              )}
            </div>

            {error && (
              <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {error}
              </div>
            )}

            <button type="submit" disabled={busy}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-dark px-6 py-3 text-sm font-bold text-white transition hover:bg-brand disabled:opacity-60">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
              {busy ? "Submitting…" : "Submit for verification"}
            </button>
            <p className="mt-3 text-center text-[11px] text-ink-mute">Credit is added after our team confirms the payment on the blockchain.</p>
          </form>

          <div className="space-y-6">
            <div className="rounded-2xl border border-hairline bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold text-brand-dark">Top-up requests</h2>
              {topups.length === 0 ? (
                <p className="mt-3 text-xs text-ink-mute">No top-ups yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-hairline">
                  {topups.map((t) => (
                    <li key={t.id} className="py-3 text-sm">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                        <span className="min-w-0 truncate font-semibold text-ink">{Number(t.amount_usdt)} USDT → {inr(t.amount_inr)}</span>
                        <StatusPill status={t.status} />
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-ink-mute">{t.tx_hash}</div>
                      <div className="mt-0.5 text-[11px] text-ink-mute">{new Date(t.created_at).toLocaleString("en-IN")}</div>
                      {t.admin_note && <div className="mt-1 text-xs text-ink-soft">Note: {t.admin_note}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-hairline bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold text-brand-dark">Balance history</h2>
              {txns.length === 0 ? (
                <p className="mt-3 text-xs text-ink-mute">Nothing here yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-hairline">
                  {txns.map((t) => (
                    <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-ink">{t.note ?? t.kind}</span>
                        <span className="block text-[11px] text-ink-mute">{new Date(t.created_at).toLocaleString("en-IN")}</span>
                      </span>
                      <span className={`font-bold ${t.amount_inr >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                        {t.amount_inr >= 0 ? "+" : "−"}{inr(Math.abs(t.amount_inr))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-amber-100 text-amber-800",
    approved: "bg-emerald-100 text-emerald-800",
    rejected: "bg-red-100 text-red-700",
  };
  const label = status === "pending" ? "Checking" : status === "approved" ? "Credited" : "Rejected";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${map[status] ?? "bg-surface-muted text-ink-soft"}`}>
      {status === "pending" ? <Clock className="size-3" /> : status === "approved" ? <Check className="size-3" /> : <X className="size-3" />} {label}
    </span>
  );
}
