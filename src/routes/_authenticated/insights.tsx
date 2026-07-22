import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { clearEvents, loadEvents, type TrackedEvent, type EventType } from "@/lib/analytics-track";
import { ArrowLeft, Trash2, RefreshCw, MessageCircle, Bot, Send, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/insights")({
  head: () => ({ meta: [{ title: "Insights — HyperHost Admin" }] }),
  component: InsightsPage,
});

const TYPE_META: Record<EventType, { label: string; icon: React.ReactNode; color: string }> = {
  wa_open: { label: "WhatsApp opened", icon: <MessageCircle className="size-3.5" />, color: "text-emerald-700 bg-emerald-50" },
  wa_template: { label: "Template click", icon: <Send className="size-3.5" />, color: "text-emerald-700 bg-emerald-50" },
  wa_send: { label: "WhatsApp send", icon: <Send className="size-3.5" />, color: "text-emerald-800 bg-emerald-100" },
  bot_open: { label: "HyperBot opened", icon: <Bot className="size-3.5" />, color: "text-brand-dark bg-brand/10" },
  bot_recommend: { label: "Bot recommended", icon: <Sparkles className="size-3.5" />, color: "text-violet-700 bg-violet-50" },
};

function InsightsPage() {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [events, setEvents] = useState<TrackedEvent[]>([]);
  const [filter, setFilter] = useState<EventType | "all">("all");

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) { setIsAdmin(false); return; }
      const { data: ok } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      setIsAdmin(!!ok);
      if (ok) setEvents(loadEvents());
    })();
  }, []);

  const stats = useMemo(() => {
    const c: Record<EventType, number> = { wa_open: 0, wa_template: 0, wa_send: 0, bot_open: 0, bot_recommend: 0 };
    for (const e of events) c[e.type] = (c[e.type] ?? 0) + 1;
    const templateBreakdown = new Map<string, number>();
    const planBreakdown = new Map<string, number>();
    for (const e of events) {
      if (e.type === "wa_template") templateBreakdown.set(e.label, (templateBreakdown.get(e.label) ?? 0) + 1);
      if (e.type === "bot_recommend") planBreakdown.set(e.label, (planBreakdown.get(e.label) ?? 0) + 1);
    }
    return {
      c,
      templates: [...templateBreakdown.entries()].sort((a, b) => b[1] - a[1]),
      plans: [...planBreakdown.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [events]);

  const filtered = filter === "all" ? events : events.filter((e) => e.type === filter);

  if (isAdmin === null) return <div className="min-h-screen bg-background"><SiteNav /><div className="p-20 text-center text-ink-mute">Checking access…</div></div>;
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <SiteNav />
        <div className="mx-auto max-w-md p-16 text-center">
          <p className="text-sm text-ink-mute">Admin only.</p>
          <button onClick={() => navigate({ to: "/auth" })} className="mt-4 rounded-lg bg-brand-dark px-4 py-2 text-sm font-semibold text-white">Sign in</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-5xl px-6 py-10 lg:px-8">
        <Link to="/_authenticated/admin" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
          <ArrowLeft className="size-3.5" /> Back to Admin
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand-dark">Support Insights</h1>
        <p className="mt-1 text-sm text-ink-mute">
          Local-browser events: WhatsApp template clicks aur HyperBot recommendation stats. Data har device par apna hai (localStorage) — cross-device aggregation ke liye Cloud tracking baad me add ki ja sakti hai.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard label="WA opens" value={stats.c.wa_open} tone="emerald" />
          <StatCard label="Template clicks" value={stats.c.wa_template} tone="emerald" />
          <StatCard label="WA sends" value={stats.c.wa_send} tone="emerald" />
          <StatCard label="Bot opens" value={stats.c.bot_open} tone="brand" />
          <StatCard label="Bot recs" value={stats.c.bot_recommend} tone="violet" />
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <BreakdownCard title="Top WhatsApp templates" empty="Koi template click abhi tak nahi." rows={stats.templates} />
          <BreakdownCard title="Top HyperBot recommendations" empty="HyperBot ne abhi tak koi plan recommend nahi kiya." rows={stats.plans} />
        </div>

        <div className="mt-8 rounded-2xl border border-hairline bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>All ({events.length})</FilterChip>
              {(Object.keys(TYPE_META) as EventType[]).map((k) => (
                <FilterChip key={k} active={filter === k} onClick={() => setFilter(k)}>{TYPE_META[k].label}</FilterChip>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setEvents(loadEvents())} className="inline-flex items-center gap-1 rounded-lg border border-hairline px-2.5 py-1.5 text-xs font-semibold hover:bg-surface-muted">
                <RefreshCw className="size-3.5" /> Refresh
              </button>
              <button
                onClick={() => { if (confirm("Clear all local events?")) { clearEvents(); setEvents([]); } }}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="size-3.5" /> Clear
              </button>
            </div>
          </div>
          <div className="max-h-[26rem] divide-y divide-hairline overflow-y-auto">
            {filtered.length === 0 && (
              <div className="p-10 text-center text-sm text-ink-mute">Koi event nahi mila.</div>
            )}
            {filtered.map((e) => {
              const meta = TYPE_META[e.type];
              return (
                <div key={e.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-xs">
                  <div className="flex items-start gap-2">
                    <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${meta.color}`}>
                      {meta.icon} {meta.label}
                    </span>
                    <div>
                      <div className="font-semibold text-brand-dark">{e.label}</div>
                      {e.meta && Object.keys(e.meta).length > 0 && (
                        <div className="mt-0.5 font-mono text-[10.5px] text-ink-mute">
                          {JSON.stringify(e.meta)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 whitespace-nowrap text-[10.5px] text-ink-mute">
                    {new Date(e.ts).toLocaleString()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone: "emerald" | "brand" | "violet" }) {
  const t = { emerald: "border-emerald-200 bg-emerald-50 text-emerald-800", brand: "border-brand/30 bg-brand/5 text-brand-dark", violet: "border-violet-200 bg-violet-50 text-violet-800" }[tone];
  return (
    <div className={`rounded-xl border-2 p-4 ${t}`}>
      <div className="text-xs font-semibold uppercase tracking-wide">{label}</div>
      <div className="mt-1 text-3xl font-extrabold">{value}</div>
    </div>
  );
}

function BreakdownCard({ title, rows, empty }: { title: string; rows: [string, number][]; empty: string }) {
  const max = rows[0]?.[1] ?? 1;
  return (
    <div className="rounded-2xl border border-hairline bg-white p-5">
      <div className="text-sm font-bold text-brand-dark">{title}</div>
      {rows.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-hairline p-6 text-center text-xs text-ink-mute">{empty}</div>
      ) : (
        <div className="mt-4 space-y-2">
          {rows.slice(0, 8).map(([label, count]) => (
            <div key={label}>
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-semibold text-ink-soft">{label}</span>
                <span className="ml-2 shrink-0 font-mono text-ink-mute">{count}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(6, (count / max) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
        active ? "border-brand bg-brand text-white" : "border-hairline bg-white text-ink-soft hover:border-brand/40 hover:text-brand"
      }`}
    >
      {children}
    </button>
  );
}
