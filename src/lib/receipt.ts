// Shared receipt formatting — used by print view, PDF download, email, and receipt preview route.
// Keeps address summary and fields identical across every output.
import jsPDF from "jspdf";
import { inr, getPlan } from "@/lib/plans";

export type ReceiptOrder = {
  id: string;
  plan_id: string;
  status: string;
  amount_inr: number;
  billing: any;
  domain: string | null;
  created_at: string;
  activated_at: string | null;
};

export type ReceiptCred = {
  server_ip: string | null;
  nameservers: string[];
} | null;

export function getAddressLines(billing: any): string[] {
  const b = billing ?? {};
  return [
    b.fullName,
    b.company,
    b.street,
    [b.city, b.state, b.postalCode].filter(Boolean).join(", "),
    b.country,
  ].filter(Boolean) as string[];
}

export function getContactLines(billing: any): string[] {
  const b = billing ?? {};
  return [
    b.email && `Email: ${b.email}`,
    b.phone && `Phone: ${b.phone}`,
    b.whatsapp && `WhatsApp: ${b.whatsapp}`,
  ].filter(Boolean) as string[];
}

export function buildReceiptText(order: ReceiptOrder, cred: ReceiptCred): string {
  const plan = getPlan(order.plan_id);
  const b = order.billing ?? {};
  const lines: (string | false | undefined)[] = [
    `HyperHost — Order Receipt`,
    `Order #${order.id.slice(0, 8).toUpperCase()}`,
    `Date: ${new Date(order.created_at).toLocaleString()}`,
    `Status: ${order.status.toUpperCase()}`,
    ``,
    `Plan: ${plan?.name ?? order.plan_id}`,
    `Domain: ${order.domain ?? "—"}`,
    `Amount: ${inr(order.amount_inr)} / ${b.cycle ?? "monthly"}`,
    b.payment?.txnRef && `Payment Ref: ${b.payment.txnRef} (${(b.payment.method ?? "").toUpperCase()})`,
    ``,
    `Billing Address:`,
    ...getAddressLines(b),
    ``,
    ...getContactLines(b),
    ``,
    cred?.server_ip && `Server IP: ${cred.server_ip}`,
    cred?.nameservers?.length && `Nameservers: ${cred.nameservers.join(", ")}`,
    ``,
    `Thank you for choosing HyperHost.`,
  ];
  return lines.filter(Boolean).join("\n");
}

export const ADMIN_WA = "919065210128";

export function renderReceiptPdf(order: ReceiptOrder, cred: ReceiptCred): jsPDF {
  const plan = getPlan(order.plan_id);
  const b = order.billing ?? {};
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const marginX = 48;
  let y = 56;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("HyperHost", marginX, y);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("Order Receipt", marginX, y + 18);
  doc.text(new Date().toLocaleString(), 547, y + 18, { align: "right" });
  y += 44;
  doc.setDrawColor(220); doc.line(marginX, y, 547, y); y += 20;

  const rows: [string, string][] = [
    ["Order ID", `#${order.id.slice(0, 8).toUpperCase()}`],
    ["Plan", plan?.name ?? order.plan_id],
    ["Domain", order.domain ?? "—"],
    ["Amount", `${inr(order.amount_inr)} / ${b.cycle ?? "monthly"}`],
    ["Status", order.status.toUpperCase()],
  ];
  if (b.payment?.txnRef) rows.push(["Payment Ref", `${b.payment.txnRef} (${(b.payment.method ?? "").toUpperCase()})`]);

  doc.setFontSize(10);
  rows.forEach(([k, v]) => {
    doc.setFont("helvetica", "bold"); doc.text(k, marginX, y);
    doc.setFont("helvetica", "normal"); doc.text(String(v), marginX + 110, y);
    y += 18;
  });

  y += 12;
  doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text("Billing Address", marginX, y); y += 16;
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  getAddressLines(b).forEach((l) => { doc.text(l, marginX, y); y += 14; });

  y += 10;
  getContactLines(b).forEach((l) => { doc.text(l, marginX, y); y += 14; });

  if (cred?.server_ip || cred?.nameservers?.length) {
    y += 14;
    doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text("Server", marginX, y); y += 16;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    if (cred?.server_ip) { doc.text(`Server IP: ${cred.server_ip}`, marginX, y); y += 14; }
    if (cred?.nameservers?.length) { doc.text(`Nameservers: ${cred.nameservers.join(", ")}`, marginX, y); y += 14; }
  }

  y += 24;
  doc.setFontSize(9); doc.setTextColor(120);
  doc.text("Thank you for choosing HyperHost. Support: wa.me/" + ADMIN_WA, marginX, y);

  return doc;
}

// -------- WhatsApp address correction template --------

export const DEFAULT_CHANGE_TEMPLATE = `📝 *Address change request*
Order: #{{orderId}}
Customer: {{customerName}} ({{customerEmail}})

*New address:*
{{fullName}}
{{street}}
{{city}}, {{state}} {{postalCode}}
{{country}}
Phone: {{phone}}

{{reasonLine}}`;

const CHANGE_TPL_KEY = "hh_addr_change_tpl_v1";

export function loadChangeTemplate(): string {
  if (typeof window === "undefined") return DEFAULT_CHANGE_TEMPLATE;
  try { return window.localStorage.getItem(CHANGE_TPL_KEY) || DEFAULT_CHANGE_TEMPLATE; }
  catch { return DEFAULT_CHANGE_TEMPLATE; }
}

export function saveChangeTemplate(tpl: string) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(CHANGE_TPL_KEY, tpl); } catch { /* ignore */ }
}

export function renderChangeTemplate(tpl: string, vars: Record<string, string>): string {
  let out = tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "");
  // collapse any accidental multi-blank lines
  return out.replace(/\n{3,}/g, "\n\n").trim();
}
