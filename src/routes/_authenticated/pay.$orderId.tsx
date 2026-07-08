import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { supabase } from "@/integrations/supabase/client";
import { submitPayment } from "@/lib/orders.functions";
import { getPlan, inr } from "@/lib/plans";
import { Check, Copy, Loader2, ShieldCheck, ArrowRight, QrCode, Building2, Smartphone, AlertCircle } from "lucide-react";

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

const UPI_ID = "hyperhost@upi";
const BANK = {
  name: "HyperHost Cloud Pvt Ltd",
  account: "5091 2247 88104",
  ifsc: "HDFC0001234",
  bank: "HDFC Bank — Bengaluru",
};

type Phase = "collect" | "verifying" | "success" | "failed";

function PayPage() {
  const { orderId } = Route.useParams();
  const navigate = useNavigate();
  const pay = useServerFn(submitPayment);

  const [order, setOrder] = useState<Order | null>(null);
  const [method, setMethod] = useState<"upi" | "bank">("upi");
  const [txnRef, setTxnRef] = useState("");
  const [phase, setPhase] = useState<Phase>("collect");
  const [error, setError] = useState<string | null>(null);
  const [verifyStep, setVerifyStep] = useState(0);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("orders").select("*").eq("id", orderId).maybeSingle();
      setOrder(data as Order);
      if (data && (data as Order).status === "active") {
        navigate({ to: "/orders/$orderId", params: { orderId } });
      }
    })();
  }, [orderId, navigate]);

  useEffect(() => {
    if (phase !== "verifying") return;
    setVerifyStep(0);
    const t1 = setTimeout(() => setVerifyStep(1), 1200);
    const t2 = setTimeout(() => setVerifyStep(2), 3000);
    const t3 = setTimeout(() => setVerifyStep(3), 4600);
    const done = setTimeout(async () => {
      try {
        await pay({ data: { orderId, txnRef: txnRef.trim(), method } });
        setPhase("success");
        setTimeout(() => navigate({ to: "/orders/$orderId", params: { orderId } }), 1400);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Verification failed");
        setPhase("failed");
      }
    }, 6200);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(done); };
  }, [phase, orderId, method, txnRef, pay, navigate]);

  if (!order) {
    return (
      <div className="min-h-screen bg-background">
        <SiteNav />
        <div className="mx-auto max-w-3xl px-6 py-20 text-center text-ink-mute">Loading order…</div>
      </div>
    );
  }

  const plan = getPlan(order.plan_id);

  function startVerify() {
    setError(null);
    if (txnRef.trim().length < 6) {
      setError("Enter your UPI reference / bank transaction ID (min 6 characters).");
      return;
    }
    setPhase("verifying");
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-5xl px-6 py-10 lg:px-8">
        <div className="mb-6 flex items-center gap-2 text-xs">
          <span className="rounded-full bg-brand/10 px-2.5 py-1 font-bold uppercase tracking-wide text-brand">Step 6 of 6</span>
          <span className="text-ink-mute">Complete Payment · Order #{order.id.slice(0, 8)}</span>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <div>
            {phase === "collect" && (
              <>
                <h1 className="text-3xl font-extrabold text-brand-dark">Complete your payment</h1>
                <p className="mt-2 text-sm text-ink-soft">
                  Pay <strong className="text-brand-dark">{inr(order.amount_inr)}</strong> using any UPI app or bank transfer.
                  Enter the transaction reference below — our gateway will verify and provision your service instantly.
                </p>

                <div className="mt-6 grid grid-cols-2 gap-3">
                  <MethodTab active={method === "upi"} onClick={() => setMethod("upi")} icon={<Smartphone className="size-4" />} label="UPI / QR" />
                  <MethodTab active={method === "bank"} onClick={() => setMethod("bank")} icon={<Building2 className="size-4" />} label="Bank Transfer" />
                </div>

                {method === "upi" && (
                  <div className="mt-4 rounded-2xl border border-hairline bg-white p-6">
                    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                      <div className="flex size-40 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-brand/30 bg-brand/5">
                        <QrCode className="size-20 text-brand-dark/80" />
                      </div>
                      <div className="flex-1 space-y-3">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Scan with any UPI app</div>
                          <div className="mt-1 text-sm text-ink-soft">Google Pay, PhonePe, Paytm, BHIM — all supported.</div>
                        </div>
                        <CopyRow label="UPI ID" value={UPI_ID} />
                        <CopyRow label="Amount" value={`${inr(order.amount_inr)}.00`} />
                        <CopyRow label="Note" value={`VH-${order.id.slice(0, 8).toUpperCase()}`} />
                      </div>
                    </div>
                  </div>
                )}

                {method === "bank" && (
                  <div className="mt-4 rounded-2xl border border-hairline bg-white p-6">
                    <div className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Beneficiary details</div>
                    <div className="mt-3 space-y-2">
                      <CopyRow label="Account name" value={BANK.name} />
                      <CopyRow label="Account no." value={BANK.account} />
                      <CopyRow label="IFSC" value={BANK.ifsc} />
                      <CopyRow label="Bank" value={BANK.bank} />
                      <CopyRow label="Amount" value={`${inr(order.amount_inr)}.00`} />
                      <CopyRow label="Reference" value={`VH-${order.id.slice(0, 8).toUpperCase()}`} />
                    </div>
                  </div>
                )}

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
                      You can find this in your UPI app under "Transaction details" or in your bank SMS.
                    </p>
                  </label>

                  {error && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={startVerify}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-dark px-6 py-3 text-sm font-bold text-white transition hover:bg-brand"
                  >
                    <ShieldCheck className="size-4" /> Verify Payment & Activate Service
                  </button>
                  <p className="mt-3 text-center text-[11px] text-ink-mute">
                    Secured by HyperPay Manual Gateway · 256-bit SSL · Auto-reconciled
                  </p>
                </div>
              </>
            )}

            {phase === "verifying" && (
              <div className="rounded-2xl border border-hairline bg-white p-10 text-center">
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-brand/10">
                  <Loader2 className="size-8 animate-spin text-brand" />
                </div>
                <h2 className="mt-5 text-2xl font-extrabold text-brand-dark">Verifying your payment…</h2>
                <p className="mt-1 text-sm text-ink-mute">Please do not close or refresh this page.</p>

                <div className="mx-auto mt-8 max-w-md space-y-3 text-left">
                  <VerifyStep active={verifyStep >= 0} done={verifyStep >= 1} label="Connecting to HyperPay gateway" />
                  <VerifyStep active={verifyStep >= 1} done={verifyStep >= 2} label={`Matching transaction ${txnRef.slice(0, 4)}••••`} />
                  <VerifyStep active={verifyStep >= 2} done={verifyStep >= 3} label="Confirming settlement with bank" />
                  <VerifyStep active={verifyStep >= 3} done={false} label="Provisioning your server & credentials" />
                </div>
              </div>
            )}

            {phase === "success" && (
              <div className="rounded-2xl border border-green-200 bg-white p-10 text-center">
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-green-100">
                  <Check className="size-8 text-green-600" />
                </div>
                <h2 className="mt-5 text-2xl font-extrabold text-brand-dark">Payment approved!</h2>
                <p className="mt-1 text-sm text-ink-soft">Your service is active. Redirecting to your control panel details…</p>
                <Loader2 className="mx-auto mt-4 size-5 animate-spin text-brand" />
              </div>
            )}

            {phase === "failed" && (
              <div className="rounded-2xl border border-red-200 bg-white p-10 text-center">
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-red-100">
                  <AlertCircle className="size-8 text-red-600" />
                </div>
                <h2 className="mt-5 text-2xl font-extrabold text-brand-dark">Verification failed</h2>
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
                <div className="flex justify-between"><span className="text-white/70">Order</span><span className="font-mono text-xs">#{order.id.slice(0, 8)}</span></div>
              </div>
              <div className="mt-5 border-t border-white/15 bg-black/10 px-6 py-5">
                <div className="text-xs uppercase tracking-wide text-white/70">Amount due</div>
                <div className="mt-1 text-3xl font-extrabold">{inr(order.amount_inr)}.00</div>
              </div>
              <div className="border-t border-white/15 px-6 py-4 text-xs text-white/80">
                <div className="flex items-center gap-2"><ShieldCheck className="size-4" /> Credentials release only after payment is verified.</div>
              </div>
            </div>
            <div className="mt-4 rounded-xl border border-hairline bg-white p-4 text-xs text-ink-soft">
              Need help? Message us on WhatsApp with your Order ID <strong className="text-brand-dark">#{order.id.slice(0, 8)}</strong>.
            </div>
            <Link to="/dashboard" className="mt-3 block text-center text-xs font-semibold text-ink-mute hover:text-brand">
              ← Save & pay later from Dashboard
            </Link>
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
      className={`flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-bold transition ${
        active ? "border-brand bg-brand/5 text-brand-dark" : "border-hairline bg-white text-ink-soft hover:border-brand/40"
      }`}
    >
      {icon} {label}
    </button>
  );
}

function VerifyStep({ active, done, label }: { active: boolean; done: boolean; label: string }) {
  return (
    <div className={`flex items-center gap-3 rounded-lg border p-3 text-sm ${done ? "border-green-200 bg-green-50 text-green-800" : active ? "border-brand/30 bg-brand/5 text-brand-dark" : "border-hairline bg-surface-muted text-ink-mute"}`}>
      <span className="flex size-6 items-center justify-center rounded-full bg-white">
        {done ? <Check className="size-4 text-green-600" /> : active ? <Loader2 className="size-4 animate-spin text-brand" /> : <span className="size-2 rounded-full bg-ink-mute/40" />}
      </span>
      <span className="font-semibold">{label}</span>
    </div>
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
        className="rounded p-1 text-brand-dark hover:bg-white"
      >
        {copied ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}
