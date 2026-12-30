import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import QRCode from "qrcode";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { supabase } from "@/integrations/supabase/client";
import { submitPayment } from "@/lib/orders.functions";
import { payOrderWithWallet } from "@/lib/wallet.functions";
import { getPlan, inr } from "@/lib/plans";
import { Check, Copy, Loader2, ShieldCheck, Smartphone, Building2, AlertCircle, Clock, Wallet } from "lucide-react";

export const Route = createFileRoute("/_authenticated/pay/$orderId")({
  head: () => ({ meta: [{ title: "Complete payment — HyperHost" }] }),
  component: PayPage,
});

type Order = {
  id: string;
  plan_id: string;
  status: string;
  amount_inr: number;
  billing: any;
  domain: string | null;
  created_at: string;
};

type Gateway = {
  brand: string; upiId: string; upiName: string; qrDataUrl: string;
  bankName: string; bankAccount: string; bankIfsc: string; bankBranch: string; notes: string;
};
const DEFAULT_GATEWAY: Gateway = {
  brand: "HyperPay Gateway",
  upiId: "payjha@fam",
  upiName: "HyperHost",
  qrDataUrl: "",
  bankName: "HyperHost Cloud",
  bankAccount: "5091 2247 88104",
  bankIfsc: "HDFC0001234",
  bankBranch: "HDFC Bank — Bengaluru",
  notes: "",
};

type Phase = "collect" | "submitting" | "review" | "failed";

function PayPage() {
  const { orderId } = Route.useParams();
  const navigate = useNavigate();
  const pay = useServerFn(submitPayment);
  const payWallet = useServerFn(payOrderWithWallet);
  const [balance, setBalance] = useState<number | null>(null);
  const [walletBusy, setWalletBusy] = useState(false);

  const [order, setOrder] = useState<Order | null>(null);
  const [method, setMethod] = useState<"upi" | "bank" | "wallet">("upi");
  const [txnRef, setTxnRef] = useState("");
  const [phase, setPhase] = useState<Phase>("collect");
  const [error, setError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [gateway, setGateway] = useState<Gateway>(DEFAULT_GATEWAY);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("orders").select("*").eq("id", orderId).maybeSingle();
      const o = data as Order | null;
      setOrder(o);
      if (!o) return;
      if (o.status === "active") {
        navigate({ to: "/orders/$orderId", params: { orderId } });
      } else if (o.status === "payment_review") {
        setPhase("review");
      }
    })();
    supabase.rpc("wallet_balance").then(({ data }) => setBalance(Number(data ?? 0)));
    // Load admin-configured gateway
    supabase.from("site_settings").select("value").eq("key", "payment_gateway").maybeSingle()
      .then(({ data }) => { if (data?.value) setGateway({ ...DEFAULT_GATEWAY, ...(data.value as Gateway) }); });
  }, [orderId, navigate]);

  // Generate UPI QR (fallback) once we know the amount — used only when admin hasn't uploaded a custom QR
  useEffect(() => {
    if (!order) return;
    if (gateway.qrDataUrl) { setQrDataUrl(gateway.qrDataUrl); return; }
    const note = `HH-${order.id.slice(0, 8).toUpperCase()}`;
    const upiUrl = `upi://pay?pa=${encodeURIComponent(gateway.upiId)}&pn=${encodeURIComponent(gateway.upiName)}&am=${order.amount_inr}.00&cu=INR&tn=${encodeURIComponent(note)}`;
    QRCode.toDataURL(upiUrl, { width: 320, margin: 1, color: { dark: "#0f172a", light: "#ffffff" } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [order, gateway]);

  if (!order) {
    return (
      <div className="min-h-screen bg-background">
        <SiteNav />
        <div className="mx-auto max-w-3xl px-6 py-20 text-center text-ink-mute">Loading order…</div>
      </div>
    );
  }

  const plan = getPlan(order.plan_id);

  async function startSubmit() {
    setError(null);
    if (txnRef.trim().length < 6) {
      setError("Enter your UPI reference / bank transaction ID (min 6 characters).");
      return;
    }
    setPhase("submitting");
    try {
      await pay({ data: { orderId, txnRef: txnRef.trim(), method } });
      setPhase("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
      setPhase("failed");
    }
  }

  async function payFromWallet() {
    setError(null);
    setWalletBusy(true);
    try {
      await payWallet({ data: { orderId } });
      navigate({ to: "/orders/$orderId", params: { orderId } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wallet payment failed");
      setWalletBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-5xl px-6 py-10 lg:px-8">
        <div className="mb-6 flex items-center gap-2 text-xs">
          <span className="rounded-full bg-brand/10 px-2.5 py-1 font-bold uppercase tracking-wide text-brand">Step 6 of 6</span>
          <span className="text-ink-mute">Complete Payment · Order #{order.id.slice(0, 8).toUpperCase()}</span>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.5fr_1fr]">
          <div>
            {phase === "collect" && (
              <>
                <h1 className="text-3xl font-extrabold text-brand-dark">Complete your payment</h1>
                <p className="mt-2 text-sm text-ink-soft">
                  Pay <strong className="text-brand-dark">{inr(order.amount_inr)}.00</strong> to UPI ID{" "}
                  <strong className="text-brand-dark">{gateway.upiId}</strong>, then enter the transaction reference below.
                  Our team reviews and activates within minutes.
                </p>

                <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
                  <MethodTab active={method === "upi"} onClick={() => setMethod("upi")} icon={<Smartphone className="size-4" />} label="UPI / QR" />
                  <MethodTab active={method === "bank"} onClick={() => setMethod("bank")} icon={<Building2 className="size-4" />} label="Bank Transfer" />
                  <MethodTab active={method === "wallet"} onClick={() => setMethod("wallet")} icon={<Wallet className="size-4" />} label="Wallet" />
                </div>

                {method === "upi" && (
                  <div className="mt-4 rounded-2xl border border-hairline bg-white p-6">
                    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                      <div className="flex size-52 shrink-0 items-center justify-center rounded-xl border-2 border-brand/20 bg-white p-2">
                        {qrDataUrl ? (
                          <img src={qrDataUrl} alt={`UPI QR for ₹${order.amount_inr} to ${gateway.upiId}`} className="size-full" />
                        ) : (
                          <Loader2 className="size-8 animate-spin text-brand" />
                        )}
                      </div>
                      <div className="flex-1 space-y-3">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Scan & pay with any UPI app</div>
                          <div className="mt-1 text-sm text-ink-soft">GPay · PhonePe · Paytm · BHIM · Amazon Pay — all supported.</div>
                        </div>
                        <CopyRow label="UPI ID" value={gateway.upiId} />
                        <CopyRow label="Amount" value={`₹${order.amount_inr}.00`} />
                        <CopyRow label="Note" value={`HH-${order.id.slice(0, 8).toUpperCase()}`} />
                      </div>
                    </div>
                  </div>
                )}

                {method === "bank" && (
                  <div className="mt-4 rounded-2xl border border-hairline bg-white p-6">
                    <div className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Beneficiary details</div>
                    <div className="mt-3 space-y-2">
                      <CopyRow label="Account name" value={gateway.bankName} />
                      <CopyRow label="Account no." value={gateway.bankAccount} />
                      <CopyRow label="IFSC" value={gateway.bankIfsc} />
                      <CopyRow label="Bank" value={gateway.bankBranch} />
                      <CopyRow label="Amount" value={`₹${order.amount_inr}.00`} />
                      <CopyRow label="Reference" value={`HH-${order.id.slice(0, 8).toUpperCase()}`} />
                    </div>
                  </div>
                )}

                {method === "wallet" && (
                  <div className="mt-4 rounded-2xl border-2 border-brand/40 bg-white p-6 shadow-brand">
                    <div className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Wallet balance</div>
                    <div className="mt-1 text-3xl font-extrabold text-brand-dark">{balance === null ? "…" : inr(balance)}</div>
                    {balance !== null && balance >= order.amount_inr ? (
                      <>
                        <p className="mt-2 text-sm text-ink-soft">
                          {inr(order.amount_inr)} will be taken from your balance and your order goes straight to setup.
                        </p>
                        <button type="button" onClick={payFromWallet} disabled={walletBusy}
                          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-dark px-6 py-3 text-sm font-bold text-white transition hover:bg-brand disabled:opacity-60">
                          {walletBusy ? <Loader2 className="size-4 animate-spin" /> : <Wallet className="size-4" />} Pay {inr(order.amount_inr)} from wallet
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="mt-2 text-sm text-ink-soft">
                          You need {inr(Math.max(0, order.amount_inr - (balance ?? 0)))} more credit to pay for this order.
                        </p>
                        <Link to="/wallet" className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-dark px-6 py-3 text-sm font-bold text-white hover:bg-brand">
                          <Wallet className="size-4" /> Add credit with USDT
                        </Link>
                      </>
                    )}
                    {error && (
                      <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
                      </div>
                    )}
                  </div>
                )}

                {method !== "wallet" && (
                <div className="mt-6 rounded-2xl border-2 border-brand/40 bg-white p-6 shadow-brand">
                  <label className="block">
                    <span className="text-xs font-bold uppercase tracking-wide text-ink-mute">
                      UPI reference / Bank transaction ID <span className="text-brand">*</span>
                    </span>
                    <input
                      value={txnRef}
                      onChange={(e) => setTxnRef(e.target.value)}
                      placeholder="e.g. 4234 5678 9012 or UPI ref no."
                      className="mt-2 w-full rounded-lg border border-hairline bg-white px-4 py-3 font-mono text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                    <p className="mt-2 text-xs text-ink-mute">
                      You'll find this in your UPI app under "Transaction details" or in your bank SMS.
                    </p>
                  </label>

                  {error && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={startSubmit}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-dark px-6 py-3 text-sm font-bold text-white transition hover:bg-brand"
                  >
                    <ShieldCheck className="size-4" /> Submit Payment for Verification
                  </button>
                  <p className="mt-3 text-center text-[11px] text-ink-mute">
                    Secured by HyperPay · 256-bit SSL · Manual reconciliation
                  </p>
                </div>
                )}
              </>
            )}

            {phase === "submitting" && (
              <div className="rounded-2xl border border-hairline bg-white p-10 text-center">
                <Loader2 className="mx-auto size-10 animate-spin text-brand" />
                <h2 className="mt-4 text-xl font-extrabold text-brand-dark">Submitting your payment…</h2>
                <p className="mt-1 text-sm text-ink-mute">Do not close this page.</p>
              </div>
            )}

            {phase === "review" && (
              <div className="rounded-2xl border-2 border-amber-300 bg-white p-8 text-center shadow-brand">
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-amber-100">
                  <Clock className="size-8 text-amber-600" />
                </div>
                <h2 className="mt-5 text-2xl font-extrabold text-brand-dark">Payment received — awaiting verification</h2>
                <p className="mt-2 max-w-md mx-auto text-sm text-ink-soft">
                  We've notified our team on Telegram. Once your payment is confirmed against UPI{" "}
                  <strong>{gateway.upiId}</strong>, your service will activate and credentials appear on your order page. Usually within a few minutes.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link
                    to="/orders/$orderId"
                    params={{ orderId: order.id }}
                    className="rounded-xl bg-brand-dark px-5 py-2.5 text-sm font-bold text-white hover:bg-brand"
                  >
                    View my order status
                  </Link>
                  <Link
                    to="/dashboard"
                    className="rounded-xl border border-hairline bg-white px-5 py-2.5 text-sm font-bold text-ink-soft hover:bg-surface-muted"
                  >
                    Back to dashboard
                  </Link>
                </div>
              </div>
            )}

            {phase === "failed" && (
              <div className="rounded-2xl border border-red-200 bg-white p-10 text-center">
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-red-100">
                  <AlertCircle className="size-8 text-red-600" />
                </div>
                <h2 className="mt-5 text-2xl font-extrabold text-brand-dark">Submission failed</h2>
                <p className="mt-1 text-sm text-red-700">{error}</p>
                <button onClick={() => setPhase("collect")} className="mt-5 rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand">
                  Try again
                </button>
              </div>
            )}
          </div>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-white shadow-xl">
              <div className="px-6 pt-6 text-lg font-bold">Order Summary</div>
              <div className="mt-4 space-y-2 px-6 text-sm">
                <div className="flex justify-between"><span className="text-white/70">Plan</span><span className="font-semibold">{plan?.name}</span></div>
                <div className="flex justify-between"><span className="text-white/70">Domain</span><span className="font-semibold">{order.domain || "—"}</span></div>
                <div className="flex justify-between"><span className="text-white/70">Cycle</span><span className="font-semibold capitalize">{order.billing?.cycle ?? "monthly"}</span></div>
                <div className="flex justify-between"><span className="text-white/70">Order</span><span className="font-mono text-xs">#{order.id.slice(0, 8).toUpperCase()}</span></div>
              </div>
              <div className="mt-5 border-t border-white/15 bg-black/10 px-6 py-5">
                <div className="text-xs uppercase tracking-wide text-white/70">Amount due</div>
                <div className="mt-1 text-3xl font-extrabold">₹{order.amount_inr}.00</div>
              </div>
              <div className="border-t border-white/15 px-6 py-4 text-xs text-white/80">
                <div className="flex items-center gap-2"><ShieldCheck className="size-4" /> Credentials released only after payment is verified by our team.</div>
              </div>
            </div>
            <div className="mt-4 rounded-xl border border-hairline bg-white p-4 text-xs text-ink-soft">
              Need help? Message us on WhatsApp with your Order ID <strong className="text-brand-dark">#{order.id.slice(0, 8).toUpperCase()}</strong>.
            </div>
          </aside>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function MethodTab({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border-2 px-1.5 py-2.5 text-center text-[11px] font-bold leading-tight transition min-[380px]:flex-row min-[380px]:gap-1.5 min-[380px]:px-2 min-[380px]:text-xs sm:gap-2 sm:px-4 sm:text-sm ${
        active ? "border-brand bg-brand/5 text-brand-dark" : "border-hairline bg-white text-ink-soft hover:border-brand/40"
      }`}
    >
      {icon} {label}
    </button>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-hairline bg-surface-muted px-3 py-2">
      <span className="min-w-[90px] text-xs font-bold uppercase text-ink-mute">{label}</span>
      <code className="flex-1 truncate font-mono text-sm text-ink">{value}</code>
      <button
        onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
        className="max-md:inline-grid max-md:size-10 max-md:shrink-0 max-md:place-items-center rounded p-1 text-brand-dark hover:bg-white"
      >
        {copied ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}
