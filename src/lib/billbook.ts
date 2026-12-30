import { jsPDF } from "jspdf";
import { BRAND, pdfInr } from "@/lib/receipt";
import { getPlan } from "@/lib/plans";
import { gstIncluded, isValidGstin, GST_RATE_PERCENT } from "@/lib/gst";

export type BillOrder = {
  id: string;
  plan_id: string;
  status: string;
  amount_inr: number;
  billing: any;
  created_at: string;
  activated_at: string | null;
};

/** Per-order fixed charges collected at checkout. */
/** GST (18%, already inside the price) is shown on bills once a GST number is saved. */
export const GATEWAY_PER_ORDER = 10;

export type BillLine = {
  invoiceNo: string;
  date: string;
  customer: string;
  email: string;
  plan: string;
  total: number;
  gateway: number;
  /** 18% GST contained in `total`; 0 until a GST number is saved. */
  gst: number;
  net: number;
};

export type LedgerEntry = {
  id: string; kind: "income" | "expense"; entry_date: string; amount_inr: number;
  category: string; party: string | null; payment_mode: string | null; note: string | null;
};

export type ExpenseLine = { id: string; date: string; category: string; party: string; amount: number; note: string };

export type MonthBook = {
  key: string; label: string; lines: BillLine[]; expenses: ExpenseLine[];
  total: number; gateway: number; gst: number; net: number; expenseTotal: number; profit: number;
  gstin: string;
};

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const monthLabel = (k: string) => {
  const [y, m] = k.split("-").map(Number);
  return new Date(y!, m! - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });
};

/** Groups paid (active) orders into monthly bill books, newest month first. */
export function buildMonthlyBooks(orders: BillOrder[], ledger: LedgerEntry[] = [], opts: { gstin?: string } = {}): MonthBook[] {
  const gstin = opts.gstin && isValidGstin(opts.gstin) ? opts.gstin.trim().toUpperCase() : "";
  const gstOf = (total: number) => (gstin ? gstIncluded(total).gst : 0);
  const map = new Map<string, BillLine[]>();
  const expMap = new Map<string, ExpenseLine[]>();
  const paid = orders.filter((o) => o.status === "active").sort((a, b) =>
    (a.activated_at ?? a.created_at).localeCompare(b.activated_at ?? b.created_at));
  const seq = new Map<string, number>();
  for (const o of paid) {
    const d = new Date(o.activated_at ?? o.created_at);
    const k = monthKey(d);
    const n = (seq.get(k) ?? 0) + 1;
    seq.set(k, n);
    const total = Number(o.amount_inr || 0);
    const gateway = total > 0 ? GATEWAY_PER_ORDER : 0;
    const b = o.billing ?? {};
    const line: BillLine = {
      invoiceNo: `HH/${k.replace("-", "")}/${String(n).padStart(3, "0")}`,
      date: d.toLocaleDateString("en-IN"),
      customer: b.fullName || b.full_name || b.name || "Customer",
      email: b.email || "",
      plan: getPlan(o.plan_id)?.name ?? o.plan_id,
      total, gateway, gst: gstOf(total),
      net: Math.max(0, Math.round((total - gateway - gstOf(total)) * 100) / 100),
    };
    map.set(k, [...(map.get(k) ?? []), line]);
  }
  // Offline (cash / direct UPI) income entered by admin counts as real bills too.
  const offline = ledger.filter((e) => e.kind === "income").sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  for (const e of offline) {
    const k = e.entry_date.slice(0, 7);
    const n = (seq.get(k) ?? 0) + 1;
    seq.set(k, n);
    const total = Number(e.amount_inr);
    const [y, m, dd] = e.entry_date.split("-");
    map.set(k, [...(map.get(k) ?? []), {
      invoiceNo: `HH/${k.replace("-", "")}/${String(n).padStart(3, "0")}`,
      date: `${Number(dd)}/${Number(m)}/${y}`,
      customer: e.party || "Offline customer",
      email: "",
      plan: `${e.category}${e.payment_mode ? ` (${e.payment_mode})` : ""}`,
      total, gateway: 0, gst: gstOf(total), net: Math.round((total - gstOf(total)) * 100) / 100,
    }]);
  }
  for (const e of ledger.filter((x) => x.kind === "expense")) {
    const k = e.entry_date.slice(0, 7);
    expMap.set(k, [...(expMap.get(k) ?? []), { id: e.id, date: e.entry_date, category: e.category, party: e.party ?? "", amount: Number(e.amount_inr), note: e.note ?? "" }]);
    if (!map.has(k)) map.set(k, []);
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, lines]) => {
    const expenses = expMap.get(key) ?? [];
    const net = lines.reduce((s, l) => s + l.net, 0);
    const expenseTotal = expenses.reduce((s, x) => s + x.amount, 0);
    return {
      key, label: monthLabel(key), lines, expenses,
      total: lines.reduce((s, l) => s + l.total, 0),
      gateway: lines.reduce((s, l) => s + l.gateway, 0),
      gst: Math.round(lines.reduce((s, l) => s + l.gst, 0) * 100) / 100, gstin,
      net, expenseTotal, profit: net - expenseTotal,
    };
  });
}

export function downloadBookCsv(books: MonthBook[], name: string) {
  const rows = [["Month", "Invoice No", "Date", "Customer", "Email", "Plan", "Amount Received", `GST ${GST_RATE_PERCENT}% (included)`, "Gateway Fee", "Net Income"]];
  for (const m of books) {
    for (const l of m.lines) rows.push([m.label, l.invoiceNo, l.date, l.customer, l.email, l.plan, String(l.total), String(l.gst), String(l.gateway), String(l.net)]);
    rows.push([m.label, "MONTH TOTAL", "", "", "", "", String(m.total), String(m.gst), String(m.gateway), String(m.net)]);
    for (const x of m.expenses) rows.push([m.label, "EXPENSE", x.date, x.party, "", `${x.category}${x.note ? ` - ${x.note}` : ""}`, String(-x.amount), "0", "0", String(-x.amount)]);
    if (m.expenses.length) rows.push([m.label, "MONTH PROFIT", "", "", "", "", "", "", "", String(m.profit)]);
  }
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = `${name}.csv`;
  a.click();
}

export function downloadBookPdf(books: MonthBook[], name: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const cols = [40, 115, 170, 275, 365, 415, 465, 515];
  const gstin = books.find((b) => b.gstin)?.gstin ?? "";
  const header = () => {
    doc.setFillColor(15, 44, 92); doc.rect(0, 0, W, 60, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
    doc.text(`${BRAND.legal} - Bill Book`, 40, 30);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    doc.text(`${BRAND.site} | ${BRAND.email} | ${BRAND.wa}${gstin ? ` | GSTIN ${gstin}` : ""}`, 40, 46);
    doc.setTextColor(20, 20, 20);
  };
  books.forEach((m, i) => {
    if (i > 0) doc.addPage();
    header();
    let y = 90;
    doc.setFont("helvetica", "bold"); doc.setFontSize(13);
    doc.text(`Statement for ${m.label}`, 40, y); y += 22;
    doc.setFontSize(8.5);
    ["Invoice No", "Date", "Customer", "Plan", "Amount", `GST ${GST_RATE_PERCENT}%`, "Gateway", "Net"].forEach((h, j) => doc.text(h, cols[j]!, y));
    y += 6; doc.line(40, y, W - 40, y); y += 14;
    doc.setFont("helvetica", "normal");
    for (const l of m.lines) {
      if (y > H - 80) { doc.addPage(); header(); y = 90; }
      doc.text(l.invoiceNo, cols[0]!, y);
      doc.text(l.date, cols[1]!, y);
      doc.text(l.customer.slice(0, 19), cols[2]!, y);
      doc.text(l.plan.slice(0, 16), cols[3]!, y);
      doc.text(String(l.total), cols[4]!, y);
      doc.text(gstin ? String(l.gst) : "-", cols[5]!, y);
      doc.text(String(l.gateway), cols[6]!, y);
      doc.text(String(l.net), cols[7]!, y);
      y += 16;
    }
    doc.line(40, y - 8, W - 40, y - 8); y += 8;
    doc.setFont("helvetica", "bold"); doc.setFontSize(10);
    doc.text(`Invoices: ${m.lines.length}`, 40, y);
    doc.text(`Gateway fees: ${pdfInr(m.gateway)}`, 130, y);
    doc.text(`Revenue: ${pdfInr(m.total)}`, 280, y);
    doc.text(`Net: ${pdfInr(Math.round(m.net))}`, 440, y);
    if (gstin) { y += 16; doc.text(`GST ${GST_RATE_PERCENT}% included in revenue: ${pdfInr(Math.round(m.gst))}`, 40, y); }
    if (m.expenses.length) {
      y += 30;
      if (y > H - 120) { doc.addPage(); header(); y = 90; }
      doc.setFontSize(11); doc.text("Business expenses", 40, y); y += 18;
      doc.setFontSize(8.5);
      ["Date", "Category", "Paid to", "Note", "Amount"].forEach((h, j) => doc.text(h, [40, 120, 230, 340, 500][j]!, y));
      y += 6; doc.line(40, y, W - 40, y); y += 14;
      doc.setFont("helvetica", "normal");
      for (const x of m.expenses) {
        if (y > H - 80) { doc.addPage(); header(); y = 90; }
        doc.text(x.date, 40, y); doc.text(x.category.slice(0, 18), 120, y); doc.text(x.party.slice(0, 18), 230, y);
        doc.text(x.note.slice(0, 26), 340, y); doc.text(String(x.amount), 500, y); y += 16;
      }
      doc.line(40, y - 8, W - 40, y - 8); y += 8;
      doc.setFont("helvetica", "bold"); doc.setFontSize(10);
      doc.text(`Expenses: ${pdfInr(m.expenseTotal)}`, 40, y);
      doc.text(`Profit (net - expenses): ${pdfInr(m.profit)}`, 300, y);
    }
    doc.setFont("helvetica", "normal"); doc.setFontSize(8);
    doc.text("Amounts in INR. Generated from HyperHost admin records for income tax / accounting purposes.", 40, H - 30);
  });
  if (books.length > 1) {
    doc.addPage(); header();
    let y = 90;
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text("Yearly summary", 40, y); y += 24;
    doc.setFontSize(9);
    ["Month", "Invoices", "Revenue", "Expenses", "Profit"].forEach((h, j) => doc.text(h, [40, 200, 280, 360, 450][j]!, y));
    y += 16; doc.setFont("helvetica", "normal");
    for (const m of books) {
      doc.text(m.label, 40, y); doc.text(String(m.lines.length), 200, y); doc.text(pdfInr(m.total), 280, y);
      doc.text(pdfInr(m.expenseTotal), 360, y); doc.text(pdfInr(m.profit), 450, y); y += 16;
    }
    doc.setFont("helvetica", "bold");
    doc.text(`Total revenue: ${pdfInr(books.reduce((s, m) => s + m.total, 0))}   Expenses: ${pdfInr(books.reduce((s, m) => s + m.expenseTotal, 0))}   Profit: ${pdfInr(books.reduce((s, m) => s + m.profit, 0))}`, 40, y + 10);
  }
  doc.save(`${name}.pdf`);
}
