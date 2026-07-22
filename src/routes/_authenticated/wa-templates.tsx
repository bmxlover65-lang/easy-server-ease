import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import {
  DEFAULT_TEMPLATES,
  DEFAULT_WA_MSG,
  exportBundle,
  importBundle,
  loadDefaultMsg,
  loadTemplates,
  saveDefaultMsg,
  saveTemplates,
  waLink,
  type WaTemplate,
} from "@/lib/wa-templates";
import { ArrowLeft, Plus, Trash2, RotateCcw, Save, ExternalLink, Download, Upload } from "lucide-react";

export const Route = createFileRoute("/_authenticated/wa-templates")({
  head: () => ({ meta: [{ title: "WhatsApp Templates — HyperHost Admin" }] }),
  component: WaTemplatesPage,
});

function WaTemplatesPage() {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [items, setItems] = useState<WaTemplate[]>([]);
  const [defaultMsg, setDefaultMsg] = useState<string>(DEFAULT_WA_MSG);
  const [saved, setSaved] = useState(false);
  const [ioMsg, setIoMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) { setIsAdmin(false); return; }
      const { data: ok } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      setIsAdmin(!!ok);
      setItems(loadTemplates());
      setDefaultMsg(loadDefaultMsg());
    })();
  }, []);

  function update(id: string, patch: Partial<WaTemplate>) {
    setItems((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }
  function add() {
    const id = `t-${Math.random().toString(36).slice(2, 8)}`;
    setItems((l) => [...l, { id, label: "🆕 New template", msg: "Hi HyperHost, ..." }]);
  }
  function remove(id: string) {
    setItems((l) => l.filter((t) => t.id !== id));
  }
  function persist() {
    saveTemplates(items);
    saveDefaultMsg(defaultMsg.trim() || DEFAULT_WA_MSG);
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  }
  function resetAll() {
    if (!confirm("Reset all templates and default message to defaults?")) return;
    setItems(DEFAULT_TEMPLATES);
    setDefaultMsg(DEFAULT_WA_MSG);
    saveTemplates(DEFAULT_TEMPLATES);
    saveDefaultMsg(DEFAULT_WA_MSG);
  }

  function doExport() {
    const bundle = exportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hyperhost-wa-templates-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setIoMsg(`Exported ${bundle.templates.length} templates ✓`);
    setTimeout(() => setIoMsg(null), 2000);
  }

  async function onFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const { templates, defaultMsg: dm } = importBundle(parsed);
      setItems(templates);
      setDefaultMsg(dm);
      setIoMsg(`Imported ${templates.length} templates ✓`);
      setTimeout(() => setIoMsg(null), 2500);
    } catch (err) {
      setIoMsg(err instanceof Error ? `Import failed: ${err.message}` : "Import failed");
      setTimeout(() => setIoMsg(null), 3500);
    }
  }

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
      <section className="mx-auto max-w-4xl px-6 py-10 lg:px-8">
        <Link to="/_authenticated/admin" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
          <ArrowLeft className="size-3.5" /> Back to Admin
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand-dark">WhatsApp Templates</h1>
        <p className="mt-1 text-sm text-ink-mute">
          Templates aur default message customer ke browser me localStorage se load hote hain. Yahan se add / edit / delete karein — WhatsApp FAB popup me turant show honge.
        </p>

        <div className="mt-6 rounded-2xl border border-hairline bg-white p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-ink-mute">Default message</div>
          <textarea
            value={defaultMsg}
            onChange={(e) => setDefaultMsg(e.target.value)}
            rows={2}
            className="mt-2 w-full resize-none rounded-lg border border-hairline bg-surface-muted/40 px-3 py-2 text-sm text-ink outline-none focus:border-brand"
          />
          <div className="mt-2">
            <a href={waLink(defaultMsg)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline">
              <ExternalLink className="size-3" /> Preview WhatsApp link
            </a>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-hairline bg-white p-5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wide text-ink-mute">Quick templates ({items.length})</div>
            <button onClick={add} className="inline-flex items-center gap-1 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand">
              <Plus className="size-3.5" /> Add
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {items.map((t) => (
              <div key={t.id} className="rounded-xl border border-hairline p-3">
                <div className="flex items-center gap-2">
                  <input
                    value={t.label}
                    onChange={(e) => update(t.id, { label: e.target.value })}
                    placeholder="Label"
                    className="flex-1 rounded-md border border-hairline bg-white px-2.5 py-1.5 text-sm font-semibold text-brand-dark outline-none focus:border-brand"
                  />
                  <button onClick={() => remove(t.id)} aria-label="Delete" className="grid size-8 place-items-center rounded-md border border-hairline text-rose-600 hover:bg-rose-50">
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <textarea
                  value={t.msg}
                  onChange={(e) => update(t.id, { msg: e.target.value })}
                  rows={2}
                  placeholder="Message body"
                  className="mt-2 w-full resize-none rounded-md border border-hairline bg-surface-muted/40 px-2.5 py-1.5 text-[13px] text-ink-soft outline-none focus:border-brand"
                />
                <div className="mt-1.5">
                  <a href={waLink(t.msg)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline">
                    <ExternalLink className="size-3" /> Preview
                  </a>
                </div>
              </div>
            ))}
            {items.length === 0 && (
              <div className="rounded-lg border border-dashed border-hairline p-8 text-center text-xs text-ink-mute">
                No templates. Click <strong>Add</strong> to create one.
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={resetAll} className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              <RotateCcw className="size-4" /> Reset defaults
            </button>
            <button onClick={doExport} className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              <Download className="size-4" /> Export JSON
            </button>
            <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm font-semibold hover:bg-surface-muted">
              <Upload className="size-4" /> Import JSON
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFilePick} className="hidden" />
            {ioMsg && <span className="text-xs font-semibold text-brand-dark">{ioMsg}</span>}
          </div>
          <button onClick={persist} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:brightness-110">
            <Save className="size-4" /> {saved ? "Saved ✓" : "Save changes"}
          </button>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
