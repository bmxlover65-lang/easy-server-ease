import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { getPlan, inr } from "@/lib/plans";
import {
  ShieldCheck, CheckCircle2, Clock, XCircle, Loader2, Globe, Hash, Receipt, ArrowRight,
} from "lucide-react";

export const Route = createFileRoute("/verify/$orderId")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Verify receipt · HyperHost" },
      { name: "description", content: "Scan or open this page to confirm the payment and activation status of a HyperHost order receipt." },
      { property: "og:title", content: "Verify a HyperHost receipt" },
      { property: "og:description", content: "Live payment and activation status for a HyperHost order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VerifyPage,
});

type Verified = {
  found: boolean;
  error?: string;
  reference?: string;
  planId?: string;
  status?: string;
  amountInr?: number;
  domain?: string | null;
  createdAt?: string;
  activatedAt?: string | null;
  paymentStatus?: string;
  paymentMethod?: string | null;
  receiptVersion?: number;
  receiptIssuedAt?: string;
  checkedAt?: string;
};

const TONE: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  active: { label: "Active — service delivered", cls: "border-emerald-200 bg-emerald-50 text-emerald-800", icon: <CheckCircle2 className="size-5" /> },
  payment_review: { label: "Payment under review", cls: "border-amber-200 bg-amber-50 text-amber-800", icon: <Clock className="size-5" /> },
  provisioning: { label: "Provisioning in progress", cls: "border-sky-200 bg-sky-50 text-sky-800", icon: <Loader2 className="size-5" /> },
  pending_payment: { label: "Awaiting payment", cls: "border-amber-200 bg-amber-50 text-amber-800", icon: <Clock className="size-5" /> },
  cancelled: { label: "Cancelled", cls: "border-rose-200 bg-rose-50 text-rose-800", icon: <XCircle className="size-5" /> },
};

function VerifyPage() {
  const { orderId } = useParams({ from: "/verify/$orderId" });
  const [data, setData] = useState<Verified | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/public/verify/${orderId}`, { headers: { Accept: "application/json" } });
        const json = (await res.json()) as Verified;
        if (alive) setData(json);
      } catch {
        if (alive) setData({ found: false, error: "Could not reach the verification service." });
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [orderId]);

  const plan = data?.planId ? getPlan(data.planId) : null;
  const tone = data?.status ? TONE[data.status] : undefined;

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-2xl px-6 py-14 lg:px-8">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
          <ShieldCheck className="size-3.5" /> Receipt verification
        </div>
        <h1 className="text-3xl font-extrabold text-brand-dark">Verify a HyperHost receipt</h1>
        <p className="mt-1 text-sm text-ink-mute">Live payment and activation status, straight from our billing system.</p>

        <div className="mt-6 rounded-2xl border border-hairline bg-white p-6 shadow-sm">
          {loading && (
            <div className="flex items-center gap-2 py-8 text-sm text-ink-mute">
              <Loader2 className="size-4 animate-spin" /> Checking this receipt…
            </div>
          )}

          {!loading && data && !data.found && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <div className="flex items-center gap-2 font-extrabold"><XCircle className="size-4" /> Receipt not recognised</div>
              <p className="mt-1">{data.error ?? "This code does not match any receipt in our system."}</p>
            </div>
          )}

          {!loading && data?.found && (
            <>
              <div className={`flex items-center gap-3 rounded-xl border p-4 ${tone?.cls ?? "border-hairline bg-surface-muted/40 text-ink"}`}>
                {tone?.icon ?? <Receipt className="size-5" />}
                <div>
                  <div className="text-sm font-extrabold">{tone?.label ?? data.status?.replace(/_/g, " ")}</div>
                  <div className="text-[11px] opacity-80">
                    Payment {String(data.paymentStatus).replace(/_/g, " ")}
                    {data.paymentMethod ? ` · ${data.paymentMethod.toUpperCase()}` : ""}
                  </div>
                </div>
              </div>

              <dl className="mt-5 divide-y divide-hairline text-sm">
                <Row icon={<Hash className="size-3.5" />} k="Receipt reference" v={`#${data.reference}`} mono />
                <Row icon={<Receipt className="size-3.5" />} k="Receipt version" v={`v${data.receiptVersion} · issued ${new Date(data.receiptIssuedAt!).toLocaleString()}`} />
                <Row icon={<ShieldCheck className="size-3.5" />} k="Plan" v={plan?.name ?? data.planId ?? "—"} />
                <Row icon={<Globe className="size-3.5" />} k="Domain" v={data.domain ?? "—"} mono />
                <Row icon={<Receipt className="size-3.5" />} k="Amount" v={inr(data.amountInr ?? 0)} />
                <Row icon={<Clock className="size-3.5" />} k="Ordered" v={new Date(data.createdAt!).toLocaleString()} />
                {data.activatedAt && <Row icon={<CheckCircle2 className="size-3.5" />} k="Activated" v={new Date(data.activatedAt).toLocaleString()} />}
              </dl>

              <p className="mt-4 text-[11px] text-ink-mute">
                Verified {new Date(data.checkedAt!).toLocaleString()}. Personal billing details are never shown on this public page.
              </p>
            </>
          )}
        </div>

        <Link to="/dashboard" className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-brand hover:underline max-md:min-h-11">
          Sign in to your dashboard <ArrowRight className="size-4" />
        </Link>
      </section>
      <SiteFooter />
    </div>
  );
}

function Row({ icon, k, v, mono }: { icon: React.ReactNode; k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-mute">{icon}{k}</dt>
      <dd className={`truncate text-right text-sm text-brand-dark ${mono ? "font-mono" : "font-semibold"}`}>{v}</dd>
    </div>
  );
}
