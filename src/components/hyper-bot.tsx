import { useEffect, useRef, useState } from "react";
import { Bot, Send, Sparkles, X, RotateCcw } from "lucide-react";
import { WHATSAPP_HREF } from "@/components/whatsapp-fab";
import { detectPlanFromText } from "@/lib/plan-detect";
import { inr } from "@/lib/plans";
import { trackEvent, savePlanIntent } from "@/lib/analytics-track";

type Msg = { role: "user" | "assistant"; content: string };

const HISTORY_KEY = "hh_hyperbot_history_v1";

const GREETING: Msg = {
  role: "assistant",
  content:
    "Namaste! 👋 Main HyperBot hoon — HyperHost ka AI assistant. Hosting, VPS pricing, DNS setup ya order ke baare mein poochho.",
};

const QUICK_PROMPTS = [
  "VPS plans kya hain?",
  "Shared hosting kitne ka hai?",
  "Order kaise karun?",
  "DNS kaise setup karein?",
];

function loadHistory(): Msg[] {
  if (typeof window === "undefined") return [GREETING];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [GREETING];
    const parsed = JSON.parse(raw) as Msg[];
    return Array.isArray(parsed) && parsed.length ? parsed : [GREETING];
  } catch { return [GREETING]; }
}

export function HyperBot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setMessages(loadHistory()); setHydrated(true); }, []);
  useEffect(() => {
    if (!hydrated) return;
    try { window.localStorage.setItem(HISTORY_KEY, JSON.stringify(messages)); } catch { /* ignore */ }
  }, [messages, hydrated]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 120);
  }, [open]);

  function resetChat() {
    setMessages([GREETING]);
    try { window.localStorage.removeItem(HISTORY_KEY); } catch { /* ignore */ }
  }

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next: Msg[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setInput("");
    setBusy(true);

    // Local heuristic: budget/category detection → prepend fast recommendation + persist intent.
    const match = detectPlanFromText(q);
    let apiMessages = next.map((m) => ({ role: m.role, content: m.content }));
    if (match) {
      const hint = `USER_INTENT_HINT: user seems to want ${match.reason}. Recommended plan: ${match.plan.name} (${match.plan.category.toUpperCase()}) at ${inr(match.plan.priceInr)}/mo. Start your reply with a one-line recommendation of this plan, then a short justification.`;
      apiMessages = [{ role: "assistant", content: hint }, ...apiMessages];
      savePlanIntent({
        planId: match.plan.id,
        planName: match.plan.name,
        category: match.plan.category,
        priceInr: match.plan.priceInr,
        budget: match.budget,
        reason: match.reason,
        ts: Date.now(),
      });
      trackEvent("bot_recommend", `${match.plan.name} (${match.plan.category})`, { budget: match.budget, reason: match.reason, query: q.slice(0, 120) });
    }

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      const reply =
        data.reply ??
        data.error ??
        "Reply nahi mila. WhatsApp par turant help milegi.";
      setMessages((m) => [...m, { role: "assistant", content: reply }]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Network issue lag raha hai. Kripya WhatsApp par contact karein." },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-4 z-[62] flex h-[32rem] w-[22rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden max-sm:right-3 max-sm:bottom-[calc(8rem+env(safe-area-inset-bottom))] max-sm:max-h-[calc(100dvh-9.5rem-env(safe-area-inset-bottom))] max-sm:max-w-[calc(100vw-1.5rem)] rounded-2xl border border-hairline bg-white shadow-2xl sm:right-24 sm:bottom-6">
          <div className="flex items-center justify-between gap-2 bg-gradient-to-br from-brand-dark to-brand px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="relative grid size-9 place-items-center rounded-full bg-white/15">
                <Bot className="size-5" />
                <span className="absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-brand-dark bg-emerald-400" />
              </span>
              <div>
                <div className="text-sm font-bold">HyperBot</div>
                <div className="flex items-center gap-1 text-[10px] opacity-80">
                  <Sparkles className="size-3" /> AI Assistant · Online
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                aria-label="Reset chat"
                onClick={resetChat}
                className="grid size-7 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                title="Clear conversation"
              >
                <RotateCcw className="size-3.5" />
              </button>
              <button
                aria-label="Close chat"
                onClick={() => setOpen(false)}
                className="grid size-7 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-surface-muted/40 px-3 py-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-[13px] leading-relaxed shadow-sm ${
                    m.role === "user"
                      ? "rounded-tr-sm bg-brand-dark text-white"
                      : "rounded-tl-sm border border-hairline bg-white text-ink-soft"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm border border-hairline bg-white px-3 py-2 text-ink-mute">
                  <span className="size-1.5 animate-bounce rounded-full bg-brand" style={{ animationDelay: "0ms" }} />
                  <span className="size-1.5 animate-bounce rounded-full bg-brand" style={{ animationDelay: "120ms" }} />
                  <span className="size-1.5 animate-bounce rounded-full bg-brand" style={{ animationDelay: "240ms" }} />
                </div>
              </div>
            )}
            {messages.length <= 1 && !busy && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_PROMPTS.map((p) => (
                  <button
                    key={p}
                    onClick={() => send(p)}
                    className="rounded-full border border-hairline bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-dark transition-colors hover:border-brand hover:text-brand"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="flex items-center gap-2 border-t border-hairline bg-white px-3 py-2.5"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Message HyperBot..."
              disabled={busy}
              className="flex-1 rounded-full border border-hairline bg-surface-muted/60 px-3.5 py-2 text-[13px] text-ink outline-none transition-colors placeholder:text-ink-mute focus:border-brand focus:bg-white"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-dark text-white transition-all hover:bg-brand disabled:opacity-40"
            >
              <Send className="size-4" />
            </button>
          </form>
          <div className="border-t border-hairline bg-white px-3 py-1.5 text-center text-[10px] text-ink-mute">
            Human help chahiye?{" "}
            <a href={WHATSAPP_HREF} target="_blank" rel="noreferrer" className="font-semibold text-emerald-600 hover:underline">
              WhatsApp support
            </a>
          </div>
        </div>
      )}

      <button
        aria-label={open ? "Close HyperBot" : "Open HyperBot"}
        onClick={() => { const nxt = !open; setOpen(nxt); if (nxt) trackEvent("bot_open", "HyperBot opened"); }}
        className="fixed bottom-4 right-[5.25rem] z-[61] grid size-14 max-sm:right-3 max-sm:bottom-[calc(4.25rem+env(safe-area-inset-bottom))] max-sm:size-12 place-items-center rounded-full bg-gradient-to-br from-brand-dark to-brand text-white shadow-[0_12px_30px_-8px_oklch(0.55_0.22_264/0.6)] transition-transform hover:scale-110 active:scale-95 sm:bottom-6 sm:right-24"
      >
        {open ? <X className="size-6" /> : <Bot className="size-6" />}
        {!open && (
          <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-emerald-400 text-[9px] font-bold text-brand-dark ring-2 ring-white">
            AI
          </span>
        )}
      </button>
    </>
  );
}
