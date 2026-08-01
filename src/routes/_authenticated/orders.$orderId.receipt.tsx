import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getPlan, inr } from "@/lib/plans";
import { ArrowLeft, Printer, Download, Mail, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import {
  buildReceiptText, renderReceiptPdf,
  getAddressLines, getContactLines,
} from "@/lib/receipt";

export const Route = createFileRoute("/_authenticated/orders/$orderId/receipt")({
  head: () => ({ meta: [{ title: "Receipt preview — HyperHost" }] }),
  component: ReceiptPreview,
});

type Order = { id: string; plan_id: string; status: string; amount_inr: number; billing: any; domain: string | null; created_at: string; activated_at: string | null };
type Cred = { server_ip: string | null; nameservers: string[] } | null;

function ReceiptPreview() {
  const { orderId } = Route.useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [cred, setCred] = useState<Cred>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: o } = await supabase.from("orders").select("*").eq("id", orderId).maybeSingle();
      setOrder(o as Order);
      const { data: c } = await supabase
        .from("credentials").select("*").eq("order_id", orderId)
        .order("created_at", { ascending: false }).limit(1);
      setCred(((c ?? [])[0] as any) ?? null);
    })();
  }, [orderId]);

  if (!order) {
    return <div className="min-h-screen bg-slate-50 p-16 text-center text-ink-mute">Loading receipt…</div>;
  }

  const plan = getPlan(order.plan_id);
  const b = order.billing ?? {};
  const addressLines = getAddressLines(b);
  const contactLines = getContactLines(b);
  const text = buildReceiptText(order, cred);

  function handlePrint() { window.print(); }
  function handlePdf() {
    renderReceiptPdf(order!, cred).save(`hyperhost-receipt-${order!.id.slice(0, 8)}.pdf`);
    toast.success("PDF receipt downloaded");
  }
  function handleEmail() {
    const to = b.email ?? "";
    if (!to) { toast.error("No email on file"); return; }
    const subject = encodeURIComponent(`HyperHost Receipt — Order #${order!.id.slice(0, 8).toUpperCase()}`);
    window.location.href = `mailto:${to}?subject=${subject}&body=${encodeURIComponent(text)}`;
  }
  async function copyAll() {
    try { await navigator.clipboard.writeText(text); setCopied(true); toast.success("Receipt copied"); setTimeout(() => setCopied(false), 1500); }
    catch { toast.error("Could not copy"); }
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <style>{`
        @media print {
          @page { margin: 14mm; }
          body { background: #fff !important; }
          .no-print { display: none !important; }
          .receipt-sheet { box-shadow: none !important; border: none !important; margin: 0 !important; }
        }
      `}</style>

      <div className="no-print sticky top-0 z-10 border-b border-hairline bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link to="/orders/$orderId" params={{ orderId: order.id }} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-mute hover:text-brand">
            <ArrowLeft className="size-4" /> Back to order
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={copyAll} className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-brand-dark hover:border-brand">
              {copied ? <Check className="size-3.5 text-green-600" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy text"}
            </button>
            <button onClick={handleEmail} className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-brand-dark hover:border-brand">
              <Mail className="size-3.5" /> Email
            </button>
            <button onClick={handlePdf} className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-brand-dark hover:border-brand">
              <Download className="size-3.5" /> PDF
            </button>
            <button onClick={handlePrint} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-brand">
              <Printer className="size-3.5" /> Print
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
        <div className="receipt-sheet mx-auto max-w-3xl rounded-2xl border border-hairline bg-white p-8 shadow-xl sm:p-12">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-6">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-brand-dark to-brand">
                <svg viewBox="0 0 24 24" className="size-6 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 2 L21 7 L21 17 L12 22 L3 17 L3 7 Z" />
                  <path d="M12 22 L12 12" opacity="0.6" />
                  <path d="M12 12 L3 7" opacity="0.6" />
                  <path d="M12 12 L21 7" opacity="0.6" />
                </svg>
              </span>
              <div>
                <div className="text-2xl font-extrabold leading-none text-brand-dark">Hyper<span className="text-brand">Host</span></div>
                <div className="mt-1 text-[10px] uppercase tracking-widest text-ink-mute">Payment Receipt</div>
                <div className="mt-0.5 text-[10px] text-ink-mute">hyperhostbe.com · support@hyperhostbe.com</div>
              </div>
            </div>
            <div className="text-right text-xs text-ink-mute">
              <div><span className="font-bold text-brand-dark">Order</span> #{order.id.slice(0, 8).toUpperCase()}</div>
              <div>{new Date(order.created_at).toLocaleString()}</div>
              <div className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">{order.status}</div>
            </div>
          </div>


          <section className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Plan</div>
              <div className="mt-1 text-sm font-bold text-brand-dark">{plan?.name ?? order.plan_id}</div>
              <div className="mt-4 text-[10px] font-bold uppercase tracking-wide text-ink-mute">Domain</div>
              <div className="mt-1 text-sm text-ink">{order.domain ?? "—"}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Amount</div>
              <div className="mt-1 text-lg font-extrabold text-brand-dark">{inr(order.amount_inr)}</div>
              <div className="text-[11px] text-ink-mute">/ {b.cycle ?? "monthly"}</div>
              {b.payment?.txnRef && (
                <div className="mt-3 text-[11px] text-ink-mute">
                  Ref <code className="font-mono">{b.payment.txnRef}</code> · {(b.payment.method ?? "").toUpperCase()}
                </div>
              )}
            </div>
          </section>

          <section className="mt-8 border-t border-hairline pt-6">
            <div className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Billing Address</div>
            <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-brand-dark">
{addressLines.join("\n")}
            </pre>
            {contactLines.length > 0 && (
              <div className="mt-3 space-y-0.5 text-xs text-ink-soft">
                {contactLines.map((l) => <div key={l}>{l}</div>)}
              </div>
            )}
          </section>

          {(cred?.server_ip || cred?.nameservers?.length) && (
            <section className="mt-8 border-t border-hairline pt-6">
              <div className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Server</div>
              <div className="mt-2 space-y-1 text-sm text-ink">
                {cred?.server_ip && <div><span className="text-ink-mute">Server IP:</span> <code className="font-mono">{cred.server_ip}</code></div>}
                {cred?.nameservers?.length ? <div><span className="text-ink-mute">Nameservers:</span> <code className="font-mono">{cred.nameservers.join(", ")}</code></div> : null}
              </div>
            </section>
          )}

          <div className="mt-10 border-t border-hairline pt-4 text-center text-[11px] text-ink-mute">
            Thank you for choosing HyperHost. Support: wa.me/919065210128
          </div>
        </div>
      </div>
    </div>
  );
}
