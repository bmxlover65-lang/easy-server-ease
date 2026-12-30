import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AdminShell, ShellButton } from "@/components/admin-shell";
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
import { Plus, Trash2, RotateCcw, Save, ExternalLink, Download, Upload } from "lucide-react";

export const Route = createFileRoute("/_authenticated/wa-templates")({
  head: () => ({
    meta: [
      { title: "WhatsApp templates — HyperHost Admin" },
      { name: "description", content: "Manage the quick WhatsApp reply templates and default chat message used across HyperHost." },
      { property: "og:title", content: "WhatsApp templates — HyperHost Admin" },
      { property: "og:description", content: "Manage the quick WhatsApp reply templates and default chat message used across HyperHost." },
    ],
  }),
  component: WaTemplatesPage,
});

function WaTemplatesPage() {
  const [items, setItems] = useState<WaTemplate[]>([]);
  const [defaultMsg, setDefaultMsg] = useState<string>(DEFAULT_WA_MSG);
  const [saved, setSaved] = useState(false);
  const [ioMsg, setIoMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setItems(loadTemplates());
    setDefaultMsg(loadDefaultMsg());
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

  return (
    <AdminShell
      title="WhatsApp templates"
      subtitle="Quick replies and the default chat message shown in the WhatsApp popup"
      capability="whatsapp"
      actions={
        <>
          <ShellButton onClick={doExport}><Download className="size-4" aria-hidden="true" /> Export</ShellButton>
          <ShellButton onClick={() => fileRef.current?.click()}><Upload className="size-4" aria-hidden="true" /> Import</ShellButton>
          <ShellButton variant="solid" onClick={persist}><Save className="size-4" aria-hidden="true" /> {saved ? "Saved" : "Save changes"}</ShellButton>
        </>
      }
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-hairline bg-white p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-ink-mute">Default message</div>
          <textarea
            value={defaultMsg}
            onChange={(e) => setDefaultMsg(e.target.value)}
            rows={2}
            className="mt-2 w-full resize-none rounded-lg border border-hairline bg-surface-muted/40 px-3 py-2 text-sm text-ink outline-none focus:border-brand"
          />
          <div className="mt-2">
            <a href={waLink(defaultMsg)} target="_blank" rel="noreferrer" className="inline-flex max-md:min-h-11 items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline">
              <ExternalLink className="size-3" /> Preview WhatsApp link
            </a>
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-white p-5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wide text-ink-mute">Quick templates ({items.length})</div>
            <button onClick={add} className="max-md:min-h-10 inline-flex items-center gap-1 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand">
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
                  <a href={waLink(t.msg)} target="_blank" rel="noreferrer" className="inline-flex max-md:min-h-11 items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline">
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

        <div className="flex flex-wrap items-center justify-between gap-3">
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
      </div>
    </AdminShell>
  );
}
