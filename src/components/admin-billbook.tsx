import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, FileDown, FileSpreadsheet, Plus, Receipt, Trash2, TrendingUp, Wallet, PiggyBank } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { inr } from "@/lib/plans";
import { buildMonthlyBooks, downloadBookCsv, downloadBookPdf, type BillOrder, type LedgerEntry } from "@/lib/billbook";
import { gstinFromSetting, isValidGstin, GST_RATE_PERCENT, TAX_SETTINGS_KEY } from "@/lib/gst";

const EXPENSE_CATS = ["Server / reseller (Shulker)", "Domain", "Software / tools", "Internet / phone", "Marketing", "Salary / freelancer", "Other"];
const INCOME_CATS = ["VPS (offline)", "Hosting (offline)", "Domain (offline)", "Service / setup", "Other"];
const MODES = ["UPI", "Cash", "Bank transfer", "Card", "Other"];

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{icon}{label}</div>
      <div className="mt-1.5 text-xl font-extrabold text-foreground">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

const field = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground";

function EntryForm({ onSaved }: { onSaved: () => void }) {
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(EXPENSE_CATS[0]!);
  const [party, setParty] = useState("");
  const [mode, setMode] = useState("UPI");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) return toast.error("Enter a valid amount");
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("ledger_entries").insert({
      kind, entry_date: date, amount_inr: amt, category, party: party || null, payment_mode: mode, note: note || null, created_by: u.user?.id ?? null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(kind === "expense" ? "Expense added" : "Offline payment added");
    setAmount(""); setParty(""); setNote("");
    onSaved();
  };

  return (
    <form onSubmit={save} className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-background p-4 md:grid-cols-4">
      <div className="flex gap-1 rounded-lg bg-muted p-1 md:col-span-4 md:w-fit">
        {(["expense", "income"] as const).map((k) => (
          <button type="button" key={k} onClick={() => { setKind(k); setCategory((k === "expense" ? EXPENSE_CATS : INCOME_CATS)[0]!); }}
            className={`max-md:min-h-10 max-md:px-3.5 rounded-md px-3 py-1.5 text-sm font-semibold ${kind === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
            {k === "expense" ? "Business expense" : "Offline payment received"}
          </button>
        ))}
      </div>
      <label className="text-xs font-medium text-muted-foreground">Date<input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} required /></label>
      <label className="text-xs font-medium text-muted-foreground">Amount (₹)<input type="number" min="1" step="0.01" className={field} value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
      <label className="text-xs font-medium text-muted-foreground">Category
        <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
          {(kind === "expense" ? EXPENSE_CATS : INCOME_CATS).map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-muted-foreground">Payment mode
        <select className={field} value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map((m) => <option key={m}>{m}</option>)}</select>
      </label>
      <label className="text-xs font-medium text-muted-foreground md:col-span-2">{kind === "expense" ? "Paid to" : "Customer name"}<input className={field} value={party} onChange={(e) => setParty(e.target.value)} /></label>
      <label className="text-xs font-medium text-muted-foreground">Note / ref no.<input className={field} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div className="flex items-end">
        <button disabled={busy} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          <Plus className="size-4" /> {busy ? "Saving…" : "Add entry"}
        </button>
      </div>
    </form>
  );
}

export function AdminBillBook({ orders }: { orders: BillOrder[] }) {
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [showForm, setShowForm] = useState(false);
  const load = useCallback(async () => {
    const { data } = await supabase.from("ledger_entries").select("*").order("entry_date", { ascending: false });
    setLedger((data ?? []) as LedgerEntry[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const [gstin, setGstin] = useState("");
  const [gstinDraft, setGstinDraft] = useState("");
  useEffect(() => {
    supabase.from("site_settings").select("value").eq("key", TAX_SETTINGS_KEY).maybeSingle()
      .then(({ data }) => { const g = gstinFromSetting(data?.value); setGstin(g); setGstinDraft(g); });
  }, []);
  const saveGstin = async () => {
    const g = gstinDraft.trim().toUpperCase();
    if (g && !isValidGstin(g)) return toast.error("That is not a valid 15-character GST number.");
    const { error } = await supabase.from("site_settings").upsert({ key: TAX_SETTINGS_KEY, value: { gstin: g }, updated_at: new Date().toISOString() });
    if (error) return toast.error(error.message);
    setGstin(g);
    toast.success(g ? "GST number saved — every bill now shows 18% GST" : "GST number removed — bills show no GST");
  };

  const books = useMemo(() => buildMonthlyBooks(orders, ledger, { gstin }), [orders, ledger, gstin]);
  const [open, setOpen] = useState<string | null>(null);
  const max = Math.max(1, ...books.map((b) => b.total));
  const total = books.reduce((s, b) => s + b.total, 0);
  const expenses = books.reduce((s, b) => s + b.expenseTotal, 0);
  const profit = books.reduce((s, b) => s + b.profit, 0);
  const bills = books.reduce((s, b) => s + b.lines.length, 0);

  const remove = async (id: string) => {
    if (!confirm("Delete this entry?")) return;
    const { error } = await supabase.from("ledger_entries").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Entry deleted");
    void load();
  };
  const offlineIn = (key: string) => ledger.filter((e) => e.kind === "income" && e.entry_date.startsWith(key));

  return (
    <section className="mt-5 overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
        <div>
          <h2 className="text-lg font-bold text-foreground">Monthly revenue & bill book</h2>
          <p className="text-sm text-muted-foreground">Website orders, offline payments and business expenses — download for ITR / your CA.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">
            <Plus className="size-4" /> Add expense / offline payment
          </button>
          {books.length > 0 && (
            <>
              <button onClick={() => downloadBookPdf(books, "HyperHost-BillBook-All")} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
                <FileDown className="size-4" /> Full bill book PDF
              </button>
              <button onClick={() => downloadBookCsv(books, "HyperHost-BillBook-All")} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">
                <FileSpreadsheet className="size-4" /> Excel
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 border-b border-border p-5">
        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your GST number (GSTIN)</span>
          <input value={gstinDraft} onChange={(e) => setGstinDraft(e.target.value)} maxLength={15} placeholder="15-character GSTIN"
            className="mt-1 block w-56 rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm uppercase" />
        </label>
        <button onClick={saveGstin} className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">Save GST number</button>
        <p className="min-w-0 flex-1 text-xs text-muted-foreground">
          {gstin
            ? `Every bill shows ${GST_RATE_PERCENT}% GST (already included in the price) under GSTIN ${gstin}.`
            : `Save your GST number to show ${GST_RATE_PERCENT}% GST (included in the price) on every bill. A bill cannot show GST without a GST number.`}
        </p>
      </div>

      {showForm && <div className="border-b border-border p-5"><EntryForm onSaved={load} /></div>}

      {books.length === 0 ? (
        <p className="p-5 text-sm text-muted-foreground">No paid orders or entries yet.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4">
            <Stat icon={<TrendingUp className="size-3.5" />} label="Total revenue" value={inr(total)} sub={`${books.length} months`} />
            <Stat icon={<Wallet className="size-3.5" />} label="Expenses" value={inr(expenses)} sub="incl. entries you add" />
            <Stat icon={<PiggyBank className="size-3.5" />} label="Profit" value={inr(profit)} sub="after gateway & expenses" />
            <Stat icon={<Receipt className="size-3.5" />} label="Bills issued" value={String(bills)} sub="online + offline" />
          </div>

          <ul className="divide-y divide-border border-t border-border">
            {books.map((m) => {
              const isOpen = open === m.key;
              const off = offlineIn(m.key);
              return (
                <li key={m.key}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                    <button onClick={() => setOpen(isOpen ? null : m.key)} className="max-md:min-h-10 flex w-44 items-center gap-2 text-left font-semibold text-foreground" aria-expanded={isOpen}>
                      <ChevronDown className={`size-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      {m.label}
                    </button>
                    <div className="h-2.5 min-w-24 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (m.total / max) * 100)}%` }} />
                    </div>
                    <div className="w-40 text-right">
                      <div className="font-bold text-foreground">{inr(m.total)}</div>
                      <div className="text-xs text-muted-foreground">{m.lines.length} bills · exp {inr(m.expenseTotal)} · profit {inr(m.profit)}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => downloadBookPdf([m], `HyperHost-Bills-${m.key}`)} className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted"><FileDown className="size-3.5" />PDF</button>
                      <button onClick={() => downloadBookCsv([m], `HyperHost-Bills-${m.key}`)} className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted"><FileSpreadsheet className="size-3.5" />Excel</button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="space-y-4 overflow-x-auto bg-muted/40 px-5 pb-4">
                      {m.lines.length > 0 && (
                        <table className="w-full text-sm">
                          <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                            <tr><th className="py-2">Bill no.</th><th>Date</th><th>Customer</th><th>Plan / item</th><th className="text-right">Amount</th>{gstin && <th className="text-right">GST {GST_RATE_PERCENT}%</th>}<th className="text-right">Gateway</th><th className="text-right">Net</th></tr>
                          </thead>
                          <tbody>
                            {m.lines.map((l) => (
                              <tr key={l.invoiceNo} className="border-t border-border">
                                <td className="py-2 font-mono text-xs">{l.invoiceNo}</td><td>{l.date}</td><td>{l.customer}</td><td>{l.plan}</td>
                                <td className="text-right font-semibold">{inr(l.total)}</td>{gstin && <td className="text-right text-muted-foreground">₹{l.gst.toFixed(2)}</td>}<td className="text-right text-muted-foreground">{inr(l.gateway)}</td><td className="text-right">{inr(l.net)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {(m.expenses.length > 0 || off.length > 0) && (
                        <div>
                          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Entries you added</div>
                          <table className="w-full text-sm">
                            <tbody>
                              {[...off.map((e) => ({ id: e.id, date: e.entry_date, type: "Offline income", cat: e.category, party: e.party ?? "", amt: Number(e.amount_inr) })),
                                ...m.expenses.map((x) => ({ id: x.id, date: x.date, type: "Expense", cat: x.category, party: x.party, amt: -x.amount }))].map((r) => (
                                <tr key={r.id} className="border-t border-border">
                                  <td className="py-2">{r.date}</td><td>{r.type}</td><td>{r.cat}</td><td>{r.party}</td>
                                  <td className="text-right font-semibold">{r.amt < 0 ? `− ${inr(-r.amt)}` : inr(r.amt)}</td>
                                  <td className="w-10 text-right"><button onClick={() => remove(r.id)} aria-label="Delete entry" className="text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
