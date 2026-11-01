import { useMemo, useState } from "react";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { inr } from "@/lib/plans";
import { buildMonthlyBooks, downloadBookCsv, downloadBookPdf, type BillOrder } from "@/lib/billbook";

export function AdminBillBook({ orders }: { orders: BillOrder[] }) {
  const books = useMemo(() => buildMonthlyBooks(orders), [orders]);
  const [open, setOpen] = useState<string | null>(null);
  const max = Math.max(1, ...books.map((b) => b.total));

  return (
    <section className="mt-5 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">Monthly revenue & bill book</h2>
          <p className="text-sm text-muted-foreground">Month-wise income with invoice list — download for ITR / CA.</p>
        </div>
        {books.length > 0 && (
          <div className="flex gap-2">
            <button onClick={() => downloadBookPdf(books, "HyperHost-BillBook-All")} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">
              <FileDown className="size-4" /> All months PDF
            </button>
            <button onClick={() => downloadBookCsv(books, "HyperHost-BillBook-All")} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-foreground">
              <FileSpreadsheet className="size-4" /> Excel (CSV)
            </button>
          </div>
        )}
      </div>

      {books.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No paid orders yet.</p>
      ) : (
        <div className="mt-4 divide-y divide-border">
          {books.map((m) => (
            <div key={m.key} className="py-3">
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => setOpen(open === m.key ? null : m.key)} className="w-40 text-left font-semibold text-foreground">{m.label}</button>
                <div className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(m.total / max) * 100}%` }} />
                </div>
                <span className="w-28 text-right font-bold text-foreground">{inr(m.total)}</span>
                <span className="text-xs text-muted-foreground">{m.lines.length} bills · GST {inr(m.gst)}</span>
                <button onClick={() => downloadBookPdf([m], `HyperHost-Bills-${m.key}`)} className="rounded-md border border-border px-2 py-1 text-xs font-semibold">PDF</button>
                <button onClick={() => downloadBookCsv([m], `HyperHost-Bills-${m.key}`)} className="rounded-md border border-border px-2 py-1 text-xs font-semibold">CSV</button>
              </div>
              {open === m.key && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-muted-foreground">
                      <tr><th className="py-1">Invoice</th><th>Date</th><th>Customer</th><th>Plan</th><th className="text-right">GST</th><th className="text-right">Total</th></tr>
                    </thead>
                    <tbody>
                      {m.lines.map((l) => (
                        <tr key={l.invoiceNo} className="border-t border-border">
                          <td className="py-1.5 font-mono text-xs">{l.invoiceNo}</td><td>{l.date}</td><td>{l.customer}</td><td>{l.plan}</td>
                          <td className="text-right">{inr(l.gst)}</td><td className="text-right font-semibold">{inr(l.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
