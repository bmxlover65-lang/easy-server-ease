import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AdminShell } from "@/components/admin-shell";
import { adminListPromos, adminUpsertPromo, adminDeletePromo } from "@/lib/promo.functions";
import { promoLabel, type PromoCode } from "@/lib/promo";
import { Plus, Save, Trash2, Loader2, TicketPercent, Copy, Check, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/promos")({
  head: () => ({
    meta: [
      { title: "Promo Codes · Admin — HyperHost" },
      { name: "description", content: "Create and manage HyperHost discount codes: percentage or flat off, usage limits, expiry and plan restrictions." },
    ],
  }),
  component: PromosAdmin,
});

type Draft = {
  code: string;
  description: string;
  discount_type: "percent" | "flat";
  discount_value: number;
  max_discount_inr: number | null;
  min_amount_inr: number;
  category: "shared" | "cloud" | "vps" | null;
  max_uses: number | null;
  active: boolean;
  expires_at: string; // yyyy-mm-dd
};

const BLANK: Draft = {
  code: "", description: "", discount_type: "percent", discount_value: 10,
  max_discount_inr: null, min_amount_inr: 0, category: null, max_uses: null,
  active: true, expires_at: "",
};

function toDraft(p: PromoCode): Draft {
  return {
    code: p.code,
    description: p.description ?? "",
    discount_type: p.discount_type,
    discount_value: p.discount_value,
    max_discount_inr: p.max_discount_inr,
    min_amount_inr: p.min_amount_inr,
    category: p.category,
    max_uses: p.max_uses,
    active: p.active,
    expires_at: p.expires_at ? p.expires_at.slice(0, 10) : "",
  };
}

function PromosAdmin() {
  const list = useServerFn(adminListPromos);
  const upsert = useServerFn(adminUpsertPromo);
  const del = useServerFn(adminDeletePromo);

  const [promos, setPromos] = useState<PromoCode[] | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { const r = await list({}); setPromos(r.promos); }
    catch (e) { setErr(e instanceof Error ? e.message : "Load failed"); }
  }, [list]);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    if (!editing) return;
    setErr(null); setBusy(true);
    try {
      await upsert({ data: {
        code: editing.code.trim().toUpperCase(),
        description: editing.description,
        discount_type: editing.discount_type,
        discount_value: Number(editing.discount_value),
        max_discount_inr: editing.max_discount_inr ? Number(editing.max_discount_inr) : null,
        min_amount_inr: Number(editing.min_amount_inr) || 0,
        category: editing.category,
        max_uses: editing.max_uses ? Number(editing.max_uses) : null,
        active: editing.active,
        expires_at: editing.expires_at || null,
      } });
      setEditing(null);
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : "Save failed"); }
    finally { setBusy(false); }
  }

  async function remove(code: string) {
    if (!confirm(`Delete promo code "${code}"?`)) return;
    setBusy(true);
    try { await del({ data: { code } }); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Delete failed"); }
    finally { setBusy(false); }
  }

  async function copy(code: string) {
    await navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 1500);
  }

  const active = promos?.filter((p) => p.active).length ?? 0;
  const redeemed = promos?.reduce((n, p) => n + p.used_count, 0) ?? 0;

  return (
    <AdminShell
      title="Promo codes"
      subtitle="Discount codes customers can apply at checkout"
      capability="promos"
      actions={
        <button
          onClick={() => setEditing({ ...BLANK })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-sm font-bold text-white hover:bg-brand-dark"
        >
          <Plus className="size-4" /> New code
        </button>
      }
    >
      {err && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{err}</div>
      )}

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Total codes" value={promos ? String(promos.length) : "—"} />
        <Stat label="Active now" value={promos ? String(active) : "—"} />
        <Stat label="Times redeemed" value={promos ? String(redeemed) : "—"} />
      </div>

      {editing && (
        <div className="mb-6 rounded-2xl border border-hairline bg-white p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-extrabold text-brand-dark">
              <TicketPercent className="size-4 text-brand" /> {editing.code ? `Edit ${editing.code}` : "New promo code"}
            </div>
            <button onClick={() => setEditing(null)} className="rounded-lg p-1 text-ink-mute hover:bg-surface-muted">
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Code">
              <input
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                placeholder="WELCOME10"
                className="w-full rounded-xl border border-hairline px-3 py-2 font-mono text-sm uppercase"
              />
            </Field>
            <Field label="Discount type">
              <select
                value={editing.discount_type}
                onChange={(e) => setEditing({ ...editing, discount_type: e.target.value as Draft["discount_type"] })}
                className="w-full rounded-xl border border-hairline px-3 py-2 text-sm"
              >
                <option value="percent">Percentage off</option>
                <option value="flat">Flat ₹ off</option>
              </select>
            </Field>
            <Field label={editing.discount_type === "percent" ? "Percent (%)" : "Amount (₹)"}>
              <input
                type="number" min={1}
                value={editing.discount_value}
                onChange={(e) => setEditing({ ...editing, discount_value: Number(e.target.value) })}
                className="w-full rounded-xl border border-hairline px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Max discount ₹ (optional)">
              <input
                type="number" min={0}
                value={editing.max_discount_inr ?? ""}
                onChange={(e) => setEditing({ ...editing, max_discount_inr: e.target.value ? Number(e.target.value) : null })}
                placeholder="No cap"
                className="w-full rounded-xl border border-hairline px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Minimum order ₹">
              <input
                type="number" min={0}
                value={editing.min_amount_inr}
                onChange={(e) => setEditing({ ...editing, min_amount_inr: Number(e.target.value) })}
                className="w-full rounded-xl border border-hairline px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Limit to category">
              <select
                value={editing.category ?? ""}
                onChange={(e) => setEditing({ ...editing, category: (e.target.value || null) as Draft["category"] })}
                className="w-full rounded-xl border border-hairline px-3 py-2 text-sm"
              >
                <option value="">All plans</option>
                <option value="shared">Shared hosting</option>
                <option value="cloud">Cloud hosting</option>
                <option value="vps">VPS</option>
              </select>
            </Field>
            <Field label="Max uses (optional)">
              <input
                type="number" min={1}
                value={editing.max_uses ?? ""}
                onChange={(e) => setEditing({ ...editing, max_uses: e.target.value ? Number(e.target.value) : null })}
                placeholder="Unlimited"
                className="w-full rounded-xl border border-hairline px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Expires on (optional)">
              <input
                type="date"
                value={editing.expires_at}
                onChange={(e) => setEditing({ ...editing, expires_at: e.target.value })}
                className="w-full rounded-xl border border-hairline px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Description">
              <input
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="Diwali launch offer"
                className="w-full rounded-xl border border-hairline px-3 py-2 text-sm"
              />
            </Field>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-brand-dark">
              <input
                type="checkbox"
                checked={editing.active}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                className="size-4 rounded border-hairline"
              />
              Active
            </label>
            <button
              onClick={save}
              disabled={busy || editing.code.trim().length < 2}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save code
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-hairline bg-white">
        <div className="hidden gap-3 border-b border-hairline bg-surface-muted px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-ink-mute md:grid md:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
          <span>Code</span><span>Discount</span><span>Rules</span><span>Usage</span><span>Actions</span>
        </div>

        {promos === null ? (
          <div className="p-8 text-center text-sm text-ink-mute"><Loader2 className="mx-auto size-5 animate-spin" /></div>
        ) : promos.length === 0 ? (
          <div className="p-10 text-center">
            <TicketPercent className="mx-auto size-8 text-ink-mute" />
            <div className="mt-2 text-sm font-bold text-brand-dark">No promo codes yet</div>
            <p className="mt-1 text-xs text-ink-mute">Create your first discount code for checkout.</p>
          </div>
        ) : (
          promos.map((p) => {
            const expired = p.expires_at ? new Date(p.expires_at).getTime() < Date.now() : false;
            const usedUp = p.max_uses != null && p.used_count >= p.max_uses;
            const live = p.active && !expired && !usedUp;
            return (
              <div key={p.code} className="grid grid-cols-1 gap-3 border-b border-hairline px-5 py-4 last:border-0 md:grid-cols-[1.2fr_1fr_1fr_1fr_auto] md:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-brand/10 px-2 py-0.5 font-mono text-sm font-extrabold text-brand">{p.code}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${live ? "bg-emerald-100 text-emerald-700" : "bg-zinc-100 text-zinc-600"}`}>
                      {live ? "Live" : expired ? "Expired" : usedUp ? "Used up" : "Paused"}
                    </span>
                  </div>
                  {p.description && <div className="mt-1 truncate text-xs text-ink-mute">{p.description}</div>}
                </div>
                <div className="text-sm font-bold text-brand-dark">
                  {promoLabel(p)}
                  {p.max_discount_inr && <div className="text-[11px] font-normal text-ink-mute">max ₹{p.max_discount_inr}</div>}
                </div>
                <div className="text-xs text-ink-soft">
                  <div>{p.category ? `${p.category} plans only` : "All plans"}</div>
                  <div className="text-ink-mute">
                    {p.min_amount_inr ? `Min ₹${p.min_amount_inr}` : "No minimum"}
                    {p.expires_at ? ` · till ${new Date(p.expires_at).toLocaleDateString()}` : ""}
                  </div>
                </div>
                <div className="text-xs text-ink-soft">
                  <span className="font-bold text-brand-dark">{p.used_count}</span>
                  {p.max_uses != null ? ` / ${p.max_uses} uses` : " uses"}
                </div>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => copy(p.code)} title="Copy code" className="rounded-lg border border-hairline p-2 text-ink-soft hover:border-brand hover:text-brand">
                    {copied === p.code ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                  </button>
                  <button onClick={() => setEditing(toDraft(p))} className="rounded-lg border border-hairline px-3 py-1.5 text-xs font-bold text-brand-dark hover:border-brand hover:text-brand">
                    Edit
                  </button>
                  <button onClick={() => remove(p.code)} title="Delete" className="rounded-lg border border-hairline p-2 text-rose-500 hover:border-rose-300 hover:bg-rose-50">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </AdminShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-hairline bg-white p-4">
      <div className="text-[11px] font-bold uppercase tracking-widest text-ink-mute">{label}</div>
      <div className="mt-1 text-2xl font-extrabold text-brand-dark">{value}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-ink-mute">{label}</span>
      {children}
    </label>
  );
}
