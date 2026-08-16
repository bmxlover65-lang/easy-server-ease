import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ShieldCheck, Check, Scale, Ban, ServerCog } from "lucide-react";

/**
 * Mandatory usage / liability notice.
 * Shows on EVERY visit (no persistence) and BLOCKS the page until the
 * visitor explicitly agrees — no close button, no backdrop dismiss, no ESC.
 */
export function PolicyNotice() {
  const [open, setOpen] = useState(true);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const block = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", block, true);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", block, true);
    };
  }, [open]);

  if (!open) return null;

  const points = [
    {
      icon: Ban,
      title: "No gambling or illegal use",
      body: "We do not promote, endorse, sponsor or advertise gambling, betting or any restricted activity in India, Nepal, Sri Lanka or any other jurisdiction.",
    },
    {
      icon: Scale,
      title: "Used entirely at your own risk",
      body: "You alone are responsible for the content, applications and data on your server, and for complying with all local laws.",
    },
    {
      icon: ServerCog,
      title: "We are a reseller",
      body: "HyperHost does not own the underlying infrastructure. Responsibility for the platform lies with the upstream owner/provider. We accept no liability for any loss, legal action or damage.",
    },
  ];

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="policy-notice-title"
      className="fixed inset-0 z-[200] flex items-end justify-center bg-brand-dark/80 p-3 backdrop-blur-md sm:items-center sm:p-6"
    >
      <div className="animate-in fade-in zoom-in-95 w-full max-w-xl overflow-hidden rounded-3xl border border-hairline bg-white shadow-2xl duration-300">
        {/* Header */}
        <div className="relative overflow-hidden bg-brand-dark px-6 py-6 text-white">
          <div className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full bg-brand/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-10 size-40 rounded-full bg-amber-400/20 blur-3xl" />
          <div className="relative flex items-start gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-amber-400/15 text-amber-300 ring-1 ring-amber-300/30">
              <AlertTriangle className="size-5.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">
                Action required · Please read
              </p>
              <h2 id="policy-notice-title" className="mt-1 text-xl font-black tracking-tight">
                Important usage &amp; liability notice
              </h2>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="max-h-[46vh] space-y-3 overflow-y-auto px-6 py-5">
          {points.map((p) => (
            <div
              key={p.title}
              className="flex gap-3 rounded-2xl border border-hairline bg-surface-muted px-4 py-3.5"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white text-brand shadow-sm">
                <p.icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-black tracking-tight text-brand-dark">{p.title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{p.body}</p>
              </div>
            </div>
          ))}

          <Link
            to="/privacy"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand transition-opacity hover:opacity-75"
          >
            <ShieldCheck className="size-3.5" /> Read the full Privacy &amp; Usage Policy
          </Link>
        </div>

        {/* Agreement */}
        <div className="space-y-3 border-t border-hairline bg-surface-muted px-6 py-5">
          <button
            type="button"
            onClick={() => setAgreed((v) => !v)}
            aria-pressed={agreed}
            className="flex w-full items-start gap-3 rounded-2xl border border-hairline bg-white px-4 py-3 text-left transition-colors hover:border-brand/40"
          >
            <span
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors ${
                agreed ? "border-brand bg-brand text-white" : "border-hairline bg-surface-muted"
              }`}
            >
              {agreed && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="text-[13px] font-semibold leading-snug text-brand-dark">
              I have read and accept this notice, and I understand that HyperHost is a reseller and
              holds no liability for how I use the service.
            </span>
          </button>

          <button
            onClick={() => agreed && setOpen(false)}
            disabled={!agreed}
            className="btn-primary w-full py-3 text-sm disabled:cursor-not-allowed disabled:opacity-40"
          >
            Agree &amp; continue
          </button>
        </div>
      </div>
    </div>
  );
}
