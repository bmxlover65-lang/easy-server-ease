import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { supabase } from "@/integrations/supabase/client";
import { adminSaveSetting } from "@/lib/admin.functions";
import {
  ShieldCheck, ArrowLeft, QrCode, Upload, Save, Loader2, Image as ImageIcon, Trash2, Wallet,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({ meta: [{ title: "Payment Gateway · Admin — HyperHost" }] }),
  component: SettingsAdmin,
});

type Gateway = {
  brand: string;
  upiId: string;
  upiName: string;
  qrDataUrl: string;
  bankName: string;
  bankAccount: string;
  bankIfsc: string;
  bankBranch: string;
  notes: string;
};

const DEFAULT: Gateway = {
  brand: "HyperPay Gateway",
  upiId: "payjha@fam",
  upiName: "HyperHost",
  qrDataUrl: "",
  bankName: "HyperHost Cloud",
  bankAccount: "5091 2247 88104",
  bankIfsc: "HDFC0001234",
  bankBranch: "HDFC Bank — Bengaluru",
  notes: "",
};

function SettingsAdmin() {
  const save = useServerFn(adminSaveSetting);
  const fileRef = useRef<HTMLInputElement>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [g, setG] = useState<Gateway>(DEFAULT);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) { setIsAdmin(false); return; }
      const { data: ok } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      setIsAdmin(!!ok);
      if (!ok) return;
      const { data } = await supabase.from("site_settings").select("value").eq("key", "payment_gateway").maybeSingle();
      if (data?.value) setG({ ...DEFAULT, ...(data.value as Gateway) });
    })();
  }, []);

  if (isAdmin === null) return <Frame><div className="p-12 text-center text-ink-mute">Checking access…</div></Frame>;
  if (!isAdmin) return <Frame><div className="p-12 text-center text-ink-mute">Admins only.</div></Frame>;

  async function onFile(f: File | null) {
    if (!f) return;
    if (f.size > 800_000) { setErr("QR image too large (max 800 KB). Compress it first."); return; }
    setErr(null);
    const reader = new FileReader();
    reader.onload = () => setG((prev) => ({ ...prev, qrDataUrl: String(reader.result ?? "") }));
    reader.readAsDataURL(f);
  }

  async function persist() {
    setBusy(true); setErr(null); setMsg(null);
    try {
      await save({ data: { key: "payment_gateway", value: g as any } });
      setMsg("Saved · customers will see this on the pay page.");
    } catch (e) { setErr(e instanceof Error ? e.message : "Save failed"); }
    finally { setBusy(false); }
  }

  return (
    <Frame>
      <Link to="/admin" className="inline-flex items-center gap-1 text-xs font-bold text-ink-mute hover:text-brand"><ArrowLeft className="size-3" /> Admin</Link>
      <h1 className="mt-1 flex items-center gap-2 text-3xl font-extrabold text-brand-dark">
        <Wallet className="size-7 text-brand" /> HyperPay Gateway
      </h1>
      <p className="mt-1 text-sm text-ink-mute">Upload your live UPI QR + bank details. Customers see this instantly on checkout.</p>

      {err && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{err}</div>}
      {msg && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        {/* QR upload */}
        <div className="rounded-2xl border border-hairline bg-white p-5">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-ink-mute">
            <QrCode className="size-4 text-brand" /> Payment QR
          </div>
          <div className="mt-4 grid place-items-center rounded-xl border-2 border-dashed border-brand/30 bg-brand/5 p-6">
            {g.qrDataUrl ? (
              <img src={g.qrDataUrl} alt="UPI QR" className="max-h-64 rounded-lg border border-hairline bg-white p-2" />
            ) : (
              <div className="text-center text-sm text-ink-mute">
                <ImageIcon className="mx-auto size-10 text-ink-mute/60" />
                <div className="mt-2 font-semibold">No QR uploaded — customers will see a generated fallback QR for the UPI ID.</div>
              </div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-3 py-2 text-xs font-bold text-white hover:bg-brand">
              <Upload className="size-3.5" /> {g.qrDataUrl ? "Replace QR" : "Upload QR"}
            </button>
            {g.qrDataUrl && (
              <button onClick={() => setG({ ...g, qrDataUrl: "" })} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50">
                <Trash2 className="size-3.5" /> Remove
              </button>
            )}
          </div>
          <p className="mt-2 text-[11px] text-ink-mute">PNG/JPG/WebP · max 800 KB · square recommended.</p>
        </div>

        {/* Details */}
        <div className="rounded-2xl border border-hairline bg-white p-5">
          <div className="text-[11px] font-bold uppercase tracking-widest text-ink-mute">Gateway details</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <F label="Gateway brand"><input value={g.brand} onChange={(e) => setG({ ...g, brand: e.target.value })} className={inp} /></F>
            <F label="UPI display name"><input value={g.upiName} onChange={(e) => setG({ ...g, upiName: e.target.value })} className={inp} /></F>
            <F label="UPI ID"><input value={g.upiId} onChange={(e) => setG({ ...g, upiId: e.target.value })} className={inp} /></F>
            <F label="Bank account name"><input value={g.bankName} onChange={(e) => setG({ ...g, bankName: e.target.value })} className={inp} /></F>
            <F label="Account number"><input value={g.bankAccount} onChange={(e) => setG({ ...g, bankAccount: e.target.value })} className={inp} /></F>
            <F label="IFSC"><input value={g.bankIfsc} onChange={(e) => setG({ ...g, bankIfsc: e.target.value })} className={inp} /></F>
            <F label="Branch" full><input value={g.bankBranch} onChange={(e) => setG({ ...g, bankBranch: e.target.value })} className={inp} /></F>
            <F label="Notes shown to customer" full><textarea value={g.notes} onChange={(e) => setG({ ...g, notes: e.target.value })} rows={2} className={inp} placeholder="e.g. Add order ID as UPI note" /></F>
          </div>
          <button onClick={persist} disabled={busy} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-dark px-4 py-3 text-sm font-bold text-white hover:bg-brand disabled:opacity-50">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save gateway settings
          </button>
        </div>
      </div>
    </Frame>
  );
}

const inp = "w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function F({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-ink-mute">{label}</span>
      {children}
    </label>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-5xl px-6 py-10 lg:px-8">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
          <ShieldCheck className="size-3.5" /> Admin Console
        </div>
        {children}
      </section>
      <SiteFooter />
    </div>
  );
}
