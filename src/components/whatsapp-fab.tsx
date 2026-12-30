import { useEffect, useMemo, useState } from "react";
import { X, MessageCircle, Pencil, Check, Sparkles } from "lucide-react";
import {
  DEFAULT_WA_MSG,
  WHATSAPP_DISPLAY,
  WHATSAPP_NUMBER,
  loadDefaultMsg,
  loadTemplates,
  saveDefaultMsg,
  waLink,
  type WaTemplate,
} from "@/lib/wa-templates";
import { loadPlanIntent, trackEvent, type PlanIntent } from "@/lib/analytics-track";
import { inr } from "@/lib/plans";

export const WHATSAPP_HREF = waLink(DEFAULT_WA_MSG);
export { WHATSAPP_DISPLAY, WHATSAPP_NUMBER };

function composeIntentMessage(intent: PlanIntent, base: string) {
  const budgetPart = intent.budget ? ` (budget ~${inr(intent.budget)})` : "";
  return `Hi HyperHost 👋, HyperBot ne mujhe *${intent.planName}* (${intent.category.toUpperCase()}) ${inr(intent.priceInr)}/mo suggest kiya${budgetPart}. Mujhe iske baare mein aur batayein.\n\n(Original: ${base})`;
}

/** Floating WhatsApp button + tooltip popup. WhatsApp only — no calls. */
export function WhatsAppFab() {
  const [open, setOpen] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [templates, setTemplates] = useState<WaTemplate[]>([]);
  const [defaultMsg, setDefaultMsg] = useState<string>(DEFAULT_WA_MSG);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string>(DEFAULT_WA_MSG);
  const [intent, setIntent] = useState<PlanIntent | null>(null);

  useEffect(() => {
    setTemplates(loadTemplates());
    const m = loadDefaultMsg();
    setDefaultMsg(m);
    setDraft(m);
    setIntent(loadPlanIntent());
    const onStorage = () => { setTemplates(loadTemplates()); setIntent(loadPlanIntent()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Re-check intent whenever popup opens (bot may have added one).
  useEffect(() => { if (open) setIntent(loadPlanIntent()); }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setNudge(true), 2500);
    const t2 = setTimeout(() => setNudge(false), 9000);
    return () => { clearTimeout(t); clearTimeout(t2); };
  }, []);

  function commitDefault() {
    const v = draft.trim() || DEFAULT_WA_MSG;
    setDefaultMsg(v);
    saveDefaultMsg(v);
    setEditing(false);
  }

  const finalMsg = useMemo(
    () => (intent ? composeIntentMessage(intent, defaultMsg) : defaultMsg),
    [intent, defaultMsg],
  );

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-4 z-[60] w-[19rem] max-w-[calc(100vw-2rem)] animate-[fade-in_0.2s_ease-out] overflow-hidden max-sm:right-3 max-sm:bottom-[calc(8rem+env(safe-area-inset-bottom))] max-sm:max-h-[calc(100dvh-9.5rem-env(safe-area-inset-bottom))] max-sm:max-w-[calc(100vw-1.5rem)] max-sm:overflow-y-auto rounded-2xl border border-hairline bg-white shadow-2xl sm:right-6">
          <div className="flex items-center justify-between gap-2 bg-[#075E54] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-full bg-[#25D366]">
                <WhatsAppIcon className="size-5" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold">HyperHost Support</div>
                <div className="flex items-center gap-1 text-[10px] opacity-80">
                  <span className="size-1.5 rounded-full bg-emerald-300" /> Online · replies in mins
                </div>
              </div>
            </div>
            <button
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="grid size-7 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="bg-[#ECE5DD]/60 px-4 py-4">
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-[13px] text-ink-soft shadow-sm">
              Hey! 👋 Ek topic choose karein — hum turant WhatsApp par reply karenge.
            </div>

            {intent && (
              <div className="mt-3 rounded-xl border border-brand/30 bg-brand/5 p-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-brand">
                  <Sparkles className="size-3" /> HyperBot suggestion
                </div>
                <div className="mt-1 text-[12px] font-semibold text-brand-dark">
                  {intent.planName} · {intent.category.toUpperCase()} · {inr(intent.priceInr)}/mo
                </div>
                <div className="text-[10.5px] text-ink-mute">
                  Included in prefilled message.
                </div>
              </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {templates.map((t) => (
                <a
                  key={t.id}
                  href={waLink(t.msg)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackEvent("wa_template", t.label, { id: t.id })}
                  className="rounded-lg border border-emerald-500/25 bg-white px-2.5 py-2 text-left text-[11px] font-semibold text-brand-dark shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-500 hover:text-emerald-700"
                >
                  {t.label}
                </a>
              ))}
            </div>

            {/* Default message editor */}
            <div className="mt-3 rounded-lg border border-hairline bg-white p-2.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-ink-mute">
                <span>Default message</span>
                {!editing ? (
                  <button onClick={() => { setDraft(defaultMsg); setEditing(true); }} className="inline-flex items-center gap-1 text-brand hover:underline">
                    <Pencil className="size-3" /> Edit
                  </button>
                ) : (
                  <button onClick={commitDefault} className="inline-flex items-center gap-1 text-emerald-600 hover:underline">
                    <Check className="size-3" /> Save
                  </button>
                )}
              </div>
              {editing ? (
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={2}
                  className="mt-1.5 w-full resize-none rounded border border-hairline bg-surface-muted/40 px-2 py-1.5 text-[12px] text-ink outline-none focus:border-brand"
                />
              ) : (
                <div className="mt-1 whitespace-pre-wrap text-[12px] text-ink-soft">{finalMsg}</div>
              )}
            </div>

            <div className="mt-3 rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
              WhatsApp only — voice calls are not accepted. Chat karein for fastest response.
            </div>
          </div>
          <div className="border-t border-hairline bg-white p-3">
            <a
              href={waLink(finalMsg)}
              target="_blank"
              rel="noreferrer"
              onClick={() => trackEvent("wa_send", intent ? `send+intent:${intent.planName}` : "send:default", { hasIntent: !!intent })}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition-all hover:brightness-110"
            >
              <WhatsAppIcon className="size-4" /> Start WhatsApp chat
            </a>
            <div className="mt-2 text-center font-mono text-[10px] tracking-wider text-ink-mute">
              {WHATSAPP_DISPLAY}
            </div>
          </div>
        </div>
      )}

      {/* Floating button */}
      <div className="fixed bottom-4 right-4 z-[59] flex items-end gap-2 max-sm:right-3 max-sm:bottom-[calc(0.75rem+env(safe-area-inset-bottom))] sm:bottom-6 sm:right-6">
        {nudge && !open && (
          <div className="hidden animate-[fade-in_0.3s_ease-out] items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-[11px] font-semibold text-brand-dark shadow-lg sm:inline-flex">
            <MessageCircle className="size-3.5 text-brand" /> Chat on WhatsApp
          </div>
        )}
        <button
          aria-label="Open WhatsApp chat"
          onClick={() => { const nxt = !open; setOpen(nxt); if (nxt) trackEvent("wa_open", "WhatsApp popup opened"); }}
          className="group relative grid size-14 max-sm:size-12 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_12px_30px_-8px_rgba(37,211,102,0.6)] transition-transform hover:scale-110 active:scale-95"
        >
          <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-[#25D366]/60" style={{ animationDuration: "2.4s" }} />
          {open ? <X className="size-6" /> : <WhatsAppIcon className="size-7 max-sm:size-6" />}
        </button>
      </div>
    </>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
      <path d="M16.003 3C9.375 3 4 8.375 4 15c0 2.373.69 4.583 1.883 6.44L4 29l7.79-1.844A11.94 11.94 0 0 0 16.004 27C22.629 27 28 21.625 28 15S22.628 3 16.003 3zm0 21.9a9.9 9.9 0 0 1-5.048-1.383l-.362-.215-4.62 1.094 1.16-4.457-.234-.375A9.9 9.9 0 1 1 16.003 24.9zm5.66-7.42c-.31-.156-1.836-.905-2.12-1.008-.284-.104-.49-.156-.696.156-.207.313-.797 1.008-.977 1.215-.18.207-.36.234-.67.078-.31-.156-1.31-.482-2.494-1.537-.921-.821-1.545-1.836-1.726-2.148-.18-.313-.02-.482.137-.638.14-.14.31-.36.465-.541.156-.18.207-.313.31-.52.104-.207.052-.39-.026-.541-.078-.156-.696-1.68-.956-2.298-.252-.605-.51-.523-.696-.532l-.593-.01c-.207 0-.541.078-.825.39s-1.08 1.055-1.08 2.572c0 1.517 1.105 2.984 1.26 3.19.156.207 2.175 3.32 5.276 4.658.737.318 1.312.508 1.76.65.74.235 1.412.202 1.945.123.593-.089 1.836-.75 2.096-1.474.26-.723.26-1.343.182-1.474-.078-.13-.283-.207-.593-.363z"/>
    </svg>
  );
}
