import { jsPDF } from "jspdf";
import { BRAND, pdfInr } from "@/lib/receipt";
import { getPlan } from "@/lib/plans";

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
/** GST is not charged/registered right now, so bills show no GST line. */
export const GATEWAY_PER_ORDER = 10;

export type BillLine = {
  invoiceNo: string;
  date: string;
  customer: string;
  email: string;
  plan: string;
  total: number;
  gateway: number;
  net: number;
};

export type MonthBook = { key: string; label: string; lines: BillLine[]; total: number; gateway: number; net: number };

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const monthLabel = (k: string) => {
  const [y, m] = k.split("-").map(Number);
  return new Date(y!, m! - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });
};

/** Groups paid (active) orders into monthly bill books, newest month first. */
export function buildMonthlyBooks(orders: BillOrder[]): MonthBook[] {
  const map = new Map<string, BillLine[]>();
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
      total, gateway,
      net: Math.max(0, total - gateway),
    };
    map.set(k, [...(map.get(k) ?? []), line]);
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, lines]) => ({
    key, label: monthLabel(key), lines,
    total: lines.reduce((s, l) => s + l.total, 0),
    gateway: lines.reduce((s, l) => s + l.gateway, 0),
    net: lines.reduce((s, l) => s + l.net, 0),
  }));
}

export function downloadBookCsv(books: MonthBook[], name: string) {
  const rows = [["Month", "Invoice No", "Date", "Customer", "Email", "Plan", "Amount Received", "Gateway Fee", "Net Income"]];
  for (const m of books) {
    for (const l of m.lines) rows.push([m.label, l.invoiceNo, l.date, l.customer, l.email, l.plan, String(l.total), String(l.gateway), String(l.net)]);
    rows.push([m.label, "MONTH TOTAL", "", "", "", "", String(m.total), String(m.gateway), String(m.net)]);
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
  const cols = [40, 120, 180, 300, 400, 455, 500];
  const header = () => {
    doc.setFillColor(15, 44, 92); doc.rect(0, 0, W, 60, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
    doc.text(`${BRAND.legal} - Bill Book`, 40, 30);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    doc.text(`${BRAND.site} | ${BRAND.email} | ${BRAND.wa}`, 40, 46);
    doc.setTextColor(20, 20, 20);
  };
  books.forEach((m, i) => {
    if (i > 0) doc.addPage();
    header();
    let y = 90;
    doc.setFont("helvetica", "bold"); doc.setFontSize(13);
    doc.text(`Statement for ${m.label}`, 40, y); y += 22;
    doc.setFontSize(8.5);
    ["Invoice No", "Date", "Customer", "Plan", "Amount", "Gateway", "Net"].forEach((h, j) => doc.text(h, cols[j]!, y));
    y += 6; doc.line(40, y, W - 40, y); y += 14;
    doc.setFont("helvetica", "normal");
    for (const l of m.lines) {
      if (y > H - 80) { doc.addPage(); header(); y = 90; }
      doc.text(l.invoiceNo, cols[0]!, y);
      doc.text(l.date, cols[1]!, y);
      doc.text(l.customer.slice(0, 22), cols[2]!, y);
      doc.text(l.plan.slice(0, 18), cols[3]!, y);
      doc.text(String(l.total), cols[4]!, y);
      doc.text(String(l.gateway), cols[5]!, y);
      doc.text(String(l.net), cols[6]!, y);
      y += 16;
    }
    doc.line(40, y - 8, W - 40, y - 8); y += 8;
    doc.setFont("helvetica", "bold"); doc.setFontSize(10);
    doc.text(`Invoices: ${m.lines.length}`, 40, y);
    doc.text(`Gateway fees: ${pdfInr(m.gateway)}`, 160, y);
    doc.text(`Revenue: ${pdfInr(m.total)}`, 330, y);
    doc.text(`Net: ${pdfInr(m.net)}`, 470, y);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8);
    doc.text("Amounts in INR. Generated from HyperHost admin records for income tax / accounting purposes.", 40, H - 30);
  });
  if (books.length > 1) {
    doc.addPage(); header();
    let y = 90;
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text("Yearly summary", 40, y); y += 24;
    doc.setFontSize(9);
    ["Month", "Invoices", "Revenue", "Gateway", "Net income"].forEach((h, j) => doc.text(h, [40, 200, 280, 360, 450][j]!, y));
    y += 16; doc.setFont("helvetica", "normal");
    for (const m of books) {
      doc.text(m.label, 40, y); doc.text(String(m.lines.length), 200, y); doc.text(pdfInr(m.total), 280, y);
      doc.text(pdfInr(m.gateway), 360, y); doc.text(pdfInr(m.net), 450, y); y += 16;
    }
    doc.setFont("helvetica", "bold");
    doc.text(`Total revenue: ${pdfInr(books.reduce((s, m) => s + m.total, 0))}   Net: ${pdfInr(books.reduce((s, m) => s + m.net, 0))}`, 40, y + 10);
  }
  doc.save(`${name}.pdf`);
}
