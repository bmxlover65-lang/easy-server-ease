import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AdminShell } from "@/components/admin-shell";
import { adminListPlans, adminUpsertPlan, adminDeletePlan } from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { inr } from "@/lib/plans";
import {
  Plus, Trash2, Save, ShieldCheck, ArrowLeft, Server, HardDrive, Cloud, Star, Loader2, Package,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/plans")({
  head: () => ({ meta: [{ title: "Plan Catalog · Admin — HyperHost" }] }),
  component: PlansAdmin,
});

type PlanRow = {
  id: string; category: "shared" | "cloud" | "vps"; name: string; tagline: string | null;
  price_inr: number; specs: Record<string, any>; features: string[]; popular: boolean; sort_order: number;
};

const BLANK: PlanRow = {
  id: "", category: "shared", name: "", tagline: "", price_inr: 99,
  specs: {}, features: [], popular: false, sort_order: 100,
};

function PlansAdmin() {
  const list = useServerFn(adminListPlans);
  const upsert = useServerFn(adminUpsertPlan);
  const del = useServerFn(adminDeletePlan);
  const [plans, setPlans] = useState<PlanRow[] | null>(null);
  const [editing, setEditing] = useState<PlanRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<"all" | "shared" | "cloud" | "vps">("all");

  const load = useCallback(async () => {
    try { const r = await list({}); setPlans((r.plans as PlanRow[]).filter((plan) => !plan.specs["retired"])); }
    catch (e) { setErr(e instanceof Error ? e.message : "Load failed"); }
  }, [list]);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    if (!editing) return;
    setErr(null); setBusy(true);
    try {
      await upsert({ data: {
        ...editing,
        tagline: editing.tagline || "",
        features: editing.features.map((f) => f.trim()).filter(Boolean),
      } });
      setEditing(null);
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : "Save failed"); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (!confirm(`Delete plan "${id}"? Existing orders using it will still work.`)) return;
    setBusy(true);
    try { await del({ data: { id } }); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Delete failed"); }
    finally { setBusy(false); }
  }

  const filtered = (plans ?? []).filter((p) => tab === "all" || p.category === tab);
  const counts = {
    all: plans?.length ?? 0,
    shared: plans?.filter((p) => p.category === "shared").length ?? 0,
    cloud: plans?.filter((p) => p.category === "cloud").length ?? 0,
    vps: plans?.filter((p) => p.category === "vps").length ?? 0,
  };

  return (
    <Frame>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin" className="inline-flex items-center gap-1 text-xs font-bold text-ink-mute hover:text-brand max-md:min-h-11"><ArrowLeft className="size-3" /> Admin</Link>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-extrabold text-brand-dark">
            <Package className="size-7 text-brand" /> Plan Catalog
          </h1>
          <p className="mt-1 text-sm text-ink-mute">Add, edit or remove plans across Shared, Cloud, and VPS categories.</p>
        </div>
        <button
          onClick={() => setEditing({ ...BLANK, id: `custom-${Math.random().toString(36).slice(2, 6)}` })}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-dark px-4 py-2.5 text-sm font-bold text-white hover:bg-brand"
        >
          <Plus className="size-4" /> New plan
        </button>
      </div>

      {err && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{err}</div>}

      <div className="mt-5 flex flex-wrap gap-2">
        {(["all", "shared", "cloud", "vps"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`max-md:min-h-10 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
              tab === k ? "border-brand bg-brand text-white" : "border-hairline bg-white text-ink-soft hover:border-brand hover:text-brand"
            }`}
          >
            {k === "shared" && <HardDrive className="size-3.5" />}
            {k === "cloud" && <Cloud className="size-3.5" />}
            {k === "vps" && <Server className="size-3.5" />}
            {k} <span className="rounded-full bg-black/10 px-1.5 text-[10px]">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3">
        {plans === null && <div className="text-sm text-ink-mute">Loading…</div>}
        {plans && filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-hairline bg-white p-10 text-center text-sm text-ink-mute">
            No plans in this category. Click <strong>New plan</strong> to add one.
          </div>
        )}
        {filtered.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-white p-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                  p.category === "vps" ? "bg-violet-100 text-violet-700" :
                  p.category === "cloud" ? "bg-sky-100 text-sky-700" : "bg-emerald-100 text-emerald-700"
                }`}>{p.category}</span>
                {p.popular && <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800"><Star className="size-3" />Popular</span>}
                <span className="font-mono text-[11px] text-ink-mute">{p.id}</span>
              </div>
              <div className="mt-1 text-lg font-bold text-brand-dark">{p.name}</div>
              <div className="text-xs text-ink-mute">{p.tagline || "—"}</div>
              <div className="mt-1 text-xs text-ink-soft">
                {p.features.slice(0, 4).join(" · ")}{p.features.length > 4 ? ` +${p.features.length - 4} more` : ""}
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-extrabold text-brand-dark">{inr(p.price_inr)}</div>
              <div className="text-[10px] font-bold uppercase text-ink-mute">/ month</div>
              {Number(p.specs?.costInr ?? 0) > 0 && (
                <div className="mt-1 text-[11px] font-bold text-emerald-600">
                  +{inr(profitOf(p))} profit · {marginPct(p)}%
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button onClick={() => setEditing(p)} className="rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand">Edit</button>
              <button onClick={() => remove(p.id)} className="grid size-8 place-items-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50" title="Delete"><Trash2 className="size-4" /></button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setEditing(null)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-brand-dark">
                {plans?.some((p) => p.id === editing.id) ? "Edit plan" : "New plan"}
              </h2>
              <button onClick={() => setEditing(null)} className="text-ink-mute hover:text-brand-dark">✕</button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              <F label="ID (slug)"><input value={editing.id} onChange={(e) => setEditing({ ...editing, id: e.target.value })} className={input} /></F>
              <F label="Category">
                <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as any })} className={input}>
                  <option value="shared">Shared Hosting</option>
                  <option value="cloud">Cloud Hosting</option>
                  <option value="vps">VPS</option>
                </select>
              </F>
              <F label="Display name"><input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={input} /></F>
              <F label="Tagline"><input value={editing.tagline ?? ""} onChange={(e) => setEditing({ ...editing, tagline: e.target.value })} className={input} /></F>
              <F label="Price (₹ / month)"><input type="number" value={editing.price_inr} onChange={(e) => setEditing({ ...editing, price_inr: Number(e.target.value) || 0 })} className={input} /></F>
              <F label="Sort order (lower = first)"><input type="number" value={editing.sort_order} onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) || 0 })} className={input} /></F>
              <F label="Popular badge">
                <label className="flex items-center gap-2 rounded-lg border border-hairline bg-white px-3 py-2 text-sm">
                  <input type="checkbox" checked={editing.popular} onChange={(e) => setEditing({ ...editing, popular: e.target.checked })} />
                  Show "Popular"
                </label>
              </F>
              <F label="Cost price (₹ / month)">
                <input type="number" value={Number(editing.specs.costInr ?? 0)} onChange={(e) => setSpec(editing, setEditing, "costInr", Number(e.target.value) || 0)} className={input} />
              </F>
              <F label="Profit / month">
                <div className={`${input} flex items-center justify-between bg-surface-muted`}>
                  <span className={`font-bold ${profitOf(editing) >= 0 ? "text-emerald-600" : "text-rose-600"}`}>{inr(profitOf(editing))}</span>
                  <span className="text-[11px] text-ink-mute">{marginPct(editing)}% margin</span>
                </div>
              </F>

              <div className="md:col-span-2 mt-1 grid grid-cols-1 gap-3 rounded-xl border border-hairline bg-surface-muted p-3 md:grid-cols-3">
                <F label="vCPU / Cores"><input type="number" value={Number(editing.specs.vcpu ?? 0)} onChange={(e) => setSpec(editing, setEditing, "vcpu", Number(e.target.value) || 0)} className={input} /></F>
                <F label="RAM (GB)"><input type="number" value={Number(editing.specs.ramGb ?? 0)} onChange={(e) => setSpec(editing, setEditing, "ramGb", Number(e.target.value) || 0)} className={input} /></F>
                <F label="RAM type"><input value={String(editing.specs.ramType ?? "")} onChange={(e) => setSpec(editing, setEditing, "ramType", e.target.value)} className={input} placeholder="DDR4 ECC" /></F>
                <F label="Storage (GB NVMe)"><input type="number" value={Number(editing.specs.storageGb ?? 0)} onChange={(e) => setSpec(editing, setEditing, "storageGb", Number(e.target.value) || 0)} className={input} /></F>
                <F label="Bandwidth"><input value={String(editing.specs.bandwidth ?? "")} onChange={(e) => setSpec(editing, setEditing, "bandwidth", e.target.value)} className={input} placeholder="Unlimited" /></F>
                <F label="Network speed"><input value={String(editing.specs.network ?? "")} onChange={(e) => setSpec(editing, setEditing, "network", e.target.value)} className={input} placeholder="1 Gbps" /></F>
                <F label="Location(s)"><input value={String(editing.specs.location ?? "")} onChange={(e) => setSpec(editing, setEditing, "location", e.target.value)} className={input} placeholder="IN / SG / DE" /></F>
                <F label="Control panel"><input value={String(editing.specs.panel ?? "")} onChange={(e) => setSpec(editing, setEditing, "panel", e.target.value)} className={input} placeholder="cPanel" /></F>
                <F label="Websites (shared)"><input value={String(editing.specs.websites ?? "")} onChange={(e) => setSpec(editing, setEditing, "websites", e.target.value)} className={input} placeholder="1 / Unlimited" /></F>
              </div>

              <F label="Advanced specs (JSON)" full>
                <textarea
                  value={JSON.stringify(editing.specs, null, 2)}
                  onChange={(e) => { try { setEditing({ ...editing, specs: JSON.parse(e.target.value) }); } catch { /* keep typing */ } }}
                  rows={5}
                  className={`${input} font-mono text-xs`}
                  placeholder={`{"vcpu":4,"ramGb":8,"storageGb":120}`}
                />
              </F>

              <F label="Features (one per line)" full>
                <textarea
                  value={editing.features.join("\n")}
                  onChange={(e) => setEditing({ ...editing, features: e.target.value.split("\n") })}
                  rows={6}
                  className={input}
                  placeholder="4 vCPU\n8 GB RAM\n120 GB NVMe SSD"
                />
              </F>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className="rounded-lg border border-hairline bg-white px-4 py-2 text-sm font-bold text-ink-soft hover:bg-surface-muted">Cancel</button>
              <button onClick={save} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand disabled:opacity-50">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save plan
              </button>
            </div>
          </div>
        </div>
      )}
    </Frame>
  );
}

const input = "w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function profitOf(p: { price_inr: number; specs: Record<string, any> }) {
  return Math.round((p.price_inr || 0) - Number(p.specs?.costInr ?? 0));
}
function marginPct(p: { price_inr: number; specs: Record<string, any> }) {
  const price = p.price_inr || 0;
  if (!price) return 0;
  return Math.round((profitOf(p) / price) * 100);
}
function setSpec(
  editing: PlanRow,
  set: (p: PlanRow) => void,
  key: string,
  value: string | number,
) {
  const specs = { ...editing.specs };
  if (value === "" ) delete specs[key];
  else specs[key] = value;
  set({ ...editing, specs });
}


function F({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block ${full ? "md:col-span-2" : ""}`}>
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-ink-mute">{label}</span>
      {children}
    </label>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell title="Plan catalog" subtitle="Create, price and publish hosting & VPS plans" capability="plans">
      {children}
    </AdminShell>
  );
}
