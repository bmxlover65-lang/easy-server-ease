import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, X, ShieldCheck } from "lucide-react";

/**
 * Usage / liability notice popup.
 * Shows on EVERY visit (no persistence) — homepage + client dashboard.
 */
export function PolicyNotice() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-brand-dark/55 p-3 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-hairline bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-hairline bg-surface-muted px-5 py-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-500/12 text-amber-600">
            <AlertTriangle className="size-4.5" />
          </span>
          <div className="min-w-0">
            <h2 className="h-card text-base">Important usage notice</h2>
            <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-ink-mute">
              Please read before using HyperHost services
            </p>
          </div>
          <button
            aria-label="Close notice"
            onClick={() => setOpen(false)}
            className="ml-auto grid size-8 shrink-0 place-items-center rounded-lg text-ink-mute transition-colors hover:bg-white hover:text-brand-dark"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[55vh] space-y-3 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-ink-soft">
          <p>
            HyperHost is a <strong className="text-brand-dark">reseller</strong> of hosting and VPS
            infrastructure. We do <strong className="text-brand-dark">not</strong> promote, endorse,
            sponsor or advertise gambling, betting, or any illegal / restricted activity in India,
            Nepal, Sri Lanka or any other jurisdiction.
          </p>
          <p>
            Any service purchased here is used <strong className="text-brand-dark">entirely at the
            customer's own risk</strong>. The customer alone is responsible for the content,
            applications and data hosted on their server, and for complying with all local laws.
          </p>
          <p>
            As a reseller, HyperHost holds no ownership of the underlying infrastructure —
            responsibility for the platform lies with the respective upstream owner/provider. We
            accept no liability for any loss, legal action, or damage arising from customer use.
          </p>
          <p className="rounded-xl border border-hairline bg-surface-muted px-3.5 py-2.5 text-[13px]">
            By continuing to browse or use our services you accept this notice and our{" "}
            <Link to="/privacy" className="font-bold text-brand hover:underline">
              Privacy &amp; Usage Policy
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-col gap-2 border-t border-hairline px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/privacy"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-soft transition-colors hover:text-brand"
          >
            <ShieldCheck className="size-3.5" /> Read full policy
          </Link>
          <button onClick={() => setOpen(false)} className="btn-primary w-full py-2.5 text-sm sm:w-auto">
            I understand &amp; accept
          </button>
        </div>
      </div>
    </div>
  );
}
