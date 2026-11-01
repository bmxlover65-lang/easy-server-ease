import { useMemo, useState } from "react";
import { ChevronDown, FileDown, FileSpreadsheet, Receipt, TrendingUp, Trophy, Wallet } from "lucide-react";
import { inr } from "@/lib/plans";
import { buildMonthlyBooks, downloadBookCsv, downloadBookPdf, type BillOrder } from "@/lib/billbook";

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{icon}{label}</div>
      <div className="mt-1.5 text-xl font-extrabold text-foreground">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function AdminBillBook({ orders }: { orders: BillOrder[] }) {
  const books = useMemo(() => buildMonthlyBooks(orders), [orders]);
  const [open, setOpen] = useState<string | null>(null);
  const max = Math.max(1, ...books.map((b) => b.total));
  const total = books.reduce((s, b) => s + b.total, 0);
  const net = books.reduce((s, b) => s + b.net, 0);
  const bills = books.reduce((s, b) => s + b.lines.length, 0);
  const best = books.reduce<(typeof books)[number] | null>((a, b) => (!a || b.total > a.total ? b : a), null);

  return (
    <section className="mt-5 overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
        <div>
          <h2 className="text-lg font-bold text-foreground">Monthly revenue & bill book</h2>
          <p className="text-sm text-muted-foreground">Month-wise income with every bill — download for ITR / your CA.</p>
        </div>
        {books.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => downloadBookPdf(books, "HyperHost-BillBook-All")} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
              <FileDown className="size-4" /> Full bill book PDF
            </button>
            <button onClick={() => downloadBookCsv(books, "HyperHost-BillBook-All")} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">
              <FileSpreadsheet className="size-4" /> Excel
            </button>
          </div>
        )}
      </div>

      {books.length === 0 ? (
        <p className="p-5 text-sm text-muted-foreground">No paid orders yet.</p>
      ) : (
        <>
          <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4">
            <Stat icon={<TrendingUp className="size-3.5" />} label="Total revenue" value={inr(total)} sub={`${books.length} months`} />
            <Stat icon={<Wallet className="size-3.5" />} label="Net after gateway" value={inr(net)} sub={`Gateway fees ${inr(total - net)}`} />
            <Stat icon={<Receipt className="size-3.5" />} label="Bills issued" value={String(bills)} sub="paid orders" />
            <Stat icon={<Trophy className="size-3.5" />} label="Best month" value={best ? inr(best.total) : "—"} sub={best?.label} />
          </div>

          <ul className="divide-y divide-border border-t border-border">
            {books.map((m) => {
              const isOpen = open === m.key;
              return (
                <li key={m.key}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                    <button onClick={() => setOpen(isOpen ? null : m.key)} className="flex w-44 items-center gap-2 text-left font-semibold text-foreground" aria-expanded={isOpen}>
                      <ChevronDown className={`size-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      {m.label}
                    </button>
                    <div className="h-2.5 min-w-24 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (m.total / max) * 100)}%` }} />
                    </div>
                    <div className="w-32 text-right">
                      <div className="font-bold text-foreground">{inr(m.total)}</div>
                      <div className="text-xs text-muted-foreground">{m.lines.length} bills · net {inr(m.net)}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => downloadBookPdf([m], `HyperHost-Bills-${m.key}`)} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted"><FileDown className="size-3.5" />PDF</button>
                      <button onClick={() => downloadBookCsv([m], `HyperHost-Bills-${m.key}`)} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted"><FileSpreadsheet className="size-3.5" />Excel</button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="overflow-x-auto bg-muted/40 px-5 pb-4">
                      <table className="w-full text-sm">
                        <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <tr><th className="py-2">Bill no.</th><th>Date</th><th>Customer</th><th>Plan</th><th className="text-right">Amount</th><th className="text-right">Gateway</th><th className="text-right">Net</th></tr>
                        </thead>
                        <tbody>
                          {m.lines.map((l) => (
                            <tr key={l.invoiceNo} className="border-t border-border">
                              <td className="py-2 font-mono text-xs">{l.invoiceNo}</td><td>{l.date}</td><td>{l.customer}</td><td>{l.plan}</td>
                              <td className="text-right font-semibold">{inr(l.total)}</td><td className="text-right text-muted-foreground">{inr(l.gateway)}</td><td className="text-right">{inr(l.net)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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
