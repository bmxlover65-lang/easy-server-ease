// Shared receipt formatting — used by print view, PDF download, email, and receipt preview route.
// Keeps address summary and fields identical across every output.
import jsPDF from "jspdf";
import { inr, getPlan } from "@/lib/plans";
import { gstIncluded, GST_RATE_PERCENT } from "@/lib/gst";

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
    `HYPERHOST — PAYMENT RECEIPT`,
    `hyperhostbe.com · support@hyperhostbe.com · WhatsApp +91 90652 10128`,
    `------------------------------------------------------------`,
    `Receipt #${order.id.slice(0, 8).toUpperCase()}`,
    `Date: ${new Date(order.created_at).toLocaleString()}`,
    `Status: ${order.status.toUpperCase()}`,
    ``,

    `Plan: ${plan?.name ?? order.plan_id}`,
    `Domain: ${order.domain ?? "—"}`,
    `Amount: ${inr(order.amount_inr)} / ${b.cycle ?? "monthly"}`,
    b.payment?.txnRef && `Payment Ref: ${b.payment.txnRef} (${(b.payment.method ?? "").toUpperCase()})`,
    ``,
    ...(b.rdpPricing ? [
      `RDP location fee: ${inr(b.rdpPricing.locationTotal)}`,
      `RDP setup (one-time): ${inr(b.rdpPricing.setupFee)}`,
      `RDP term list-price adjustment: ${inr(b.rdpPricing.termPriceAdjustment ?? 0)}`,
      `RDP term discount (${b.rdpPricing.discountPercent}%): -${inr(b.rdpPricing.termDiscount)}`,
      `RDP recurring total: ${inr(b.rdpPricing.recurring)}`,
    ] : []),
    `Billing Address:`,
    ...getAddressLines(b),
    ``,
    ...getContactLines(b),
    ``,
    cred?.server_ip && `Server IP: ${cred.server_ip}`,
    cred?.nameservers?.length && `Nameservers: ${cred.nameservers.join(", ")}`,
    ``,
    `Thank you for choosing HyperHost.`,
    `Verify this receipt: ${verifyUrlFor(order.id)}`,
  ];
  return lines.filter(Boolean).join("\n");
}

export const ADMIN_WA = "919065210128";
export const BRAND = {
  name: "HyperHost",
  legal: "HyperHost Cloud Services",
  site: "hyperhostbe.com",
  email: "support@hyperhostbe.com",
  wa: "+91 90652 10128",
};

/** jsPDF's built-in Helvetica has no ₹ glyph (renders as "¹"), so PDFs use an ASCII-safe amount. */
export const pdfInr = (n: number) => `INR ${Number(n || 0).toLocaleString("en-IN")}`;

const BRAND_RGB: [number, number, number] = [15, 44, 92];   // brand-dark
const ACCENT_RGB: [number, number, number] = [37, 111, 219]; // brand

/** Draws the HyperHost hexagon mark as vectors (crisp at any zoom, no image assets). */
function drawLogo(doc: jsPDF, cx: number, cy: number, r: number, rgb: [number, number, number]) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 90);
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
  doc.setLineWidth(1.6);
  doc.setLineJoin("round");
  for (let i = 0; i < 6; i++) {
    const p = pts[i]!, q = pts[(i + 1) % 6]!;
    doc.line(p[0], p[1], q[0], q[1]);
  }
  // inner "Y" spokes
  doc.setLineWidth(1.1);
  doc.line(cx, cy, cx, cy + r);
  doc.line(cx, cy, pts[5]![0], pts[5]![1]);
  doc.line(cx, cy, pts[1]![0], pts[1]![1]);
}

export type ReceiptMeta = {
  /** Sequential receipt version — 1 for the original issue. */
  version?: number;
  /** Public status/verification URL encoded into the QR code. */
  verifyUrl?: string;
  /** Pre-rendered QR PNG data URL (see `buildVerifyQr`). */
  qrDataUrl?: string;
  /** Why this version was regenerated. */
  reason?: string;
  issuedAt?: string;
  /** Seller GST number; when set, the receipt shows the 18% GST inside the total. */
  gstin?: string;
};

/** Public URL a customer can open (or scan) to check payment / activation status. */
export function verifyUrlFor(orderId: string, origin?: string): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : `https://${BRAND.site}`);
  return `${base}/verify/${orderId}`;
}

export function renderReceiptPdf(order: ReceiptOrder, cred: ReceiptCred, meta: ReceiptMeta = {}): jsPDF {
  const plan = getPlan(order.plan_id);
  const b = order.billing ?? {};
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const L = 48, R = 547, W = R - L;

  // ── Header band ──
  doc.setFillColor(...BRAND_RGB);
  doc.rect(0, 0, 595, 108, "F");
  doc.setFillColor(255, 255, 255);
  drawLogo(doc, L + 18, 44, 17, [255, 255, 255]);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold"); doc.setFontSize(20);
  doc.text("HyperHost", L + 44, 42);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
  doc.setTextColor(200, 218, 245);
  doc.text(`${BRAND.site}  ·  ${BRAND.email}  ·  WhatsApp ${BRAND.wa}`, L + 44, 56);

  doc.setFont("helvetica", "bold"); doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text("PAYMENT RECEIPT", R, 42, { align: "right" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.setTextColor(200, 218, 245);
  doc.text(
    `Receipt #${order.id.slice(0, 8).toUpperCase()}${meta.version && meta.version > 1 ? ` · v${meta.version}` : ""}`,
    R, 58, { align: "right" },
  );
  doc.text(`Issued ${new Date(meta.issuedAt ?? Date.now()).toLocaleDateString()}`, R, 70, { align: "right" });

  // status pill
  const status = order.status.replace(/_/g, " ").toUpperCase();
  doc.setFillColor(...(order.status === "active" ? [22, 163, 74] as [number, number, number] : [217, 119, 6] as [number, number, number]));
  const pillW = doc.getTextWidth(status) + 18;
  doc.roundedRect(R - pillW, 80, pillW, 16, 8, 8, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(8);
  doc.text(status, R - pillW / 2, 91, { align: "center" });

  let y = 142;

  // ── Bill to / Order meta ──
  doc.setTextColor(...BRAND_RGB);
  doc.setFont("helvetica", "bold"); doc.setFontSize(9);
  doc.text("BILLED TO", L, y);
  doc.text("ORDER DETAILS", L + W / 2, y);
  doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.8);
  doc.line(L, y + 5, L + W / 2 - 16, y + 5);
  doc.line(L + W / 2, y + 5, R, y + 5);
  y += 20;

  const leftLines = [...getAddressLines(b), "", ...getContactLines(b)];
  const rightRows: [string, string][] = [
    ["Order ID", `#${order.id.slice(0, 8).toUpperCase()}`],
    ["Order date", new Date(order.created_at).toLocaleDateString()],
    ["Domain", order.domain ?? "—"],
    ["Billing cycle", String(b.cycle ?? "monthly")],
  ];
  if (b.payment?.txnRef) rightRows.push(["Payment ref", String(b.payment.txnRef)]);
  if (b.payment?.method) rightRows.push(["Method", String(b.payment.method).toUpperCase()]);

  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(51, 65, 85);
  let ly = y;
  leftLines.forEach((l, i) => { if (l) doc.text(l, L, ly); ly += i === 0 ? 14 : 13; });
  let ry = y;
  rightRows.forEach(([k, v]) => {
    doc.setTextColor(120, 133, 150); doc.text(k, L + W / 2, ry);
    doc.setTextColor(...BRAND_RGB); doc.setFont("helvetica", "bold");
    doc.text(v, R, ry, { align: "right" });
    doc.setFont("helvetica", "normal");
    ry += 14;
  });
  y = Math.max(ly, ry) + 18;

  // ── Line items table ──
  doc.setFillColor(...BRAND_RGB);
  doc.rect(L, y, W, 22, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
  doc.text("DESCRIPTION", L + 10, y + 14);
  doc.text("CYCLE", L + W - 170, y + 14);
  doc.text("AMOUNT", R - 10, y + 14, { align: "right" });
  y += 22;

  doc.setFillColor(248, 250, 252); doc.rect(L, y, W, 40, "F");
  doc.setTextColor(...BRAND_RGB); doc.setFont("helvetica", "bold"); doc.setFontSize(10.5);
  doc.text(plan?.name ?? order.plan_id, L + 10, y + 17);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(110, 124, 143);
  doc.text(
    `${(plan?.category ?? "hosting").toUpperCase()} · ${order.domain ?? "no domain"}${plan?.tagline ? ` · ${plan.tagline}` : ""}`,
    L + 10, y + 30,
  );
  doc.setTextColor(51, 65, 85); doc.setFontSize(9.5);
  doc.text(String(b.cycle ?? "monthly"), L + W - 170, y + 17);
  doc.setFont("helvetica", "bold"); doc.setTextColor(...BRAND_RGB); doc.setFontSize(11);
  doc.text(pdfInr(order.amount_inr), R - 10, y + 17, { align: "right" });
  y += 52;

  // ── Total box ──
  doc.setFillColor(...ACCENT_RGB);
  doc.roundedRect(R - 220, y, 220, 42, 6, 6, "F");
  doc.setTextColor(226, 238, 255); doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text("TOTAL PAID", R - 208, y + 17);
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(17);
  doc.text(pdfInr(order.amount_inr), R - 12, y + 30, { align: "right" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(214, 231, 255);
  doc.text(meta.gstin ? `Incl. GST ${GST_RATE_PERCENT}%` : "Inclusive of all applicable charges", R - 208, y + 32);
  y += 52;
  if (meta.gstin) {
    const split = gstIncluded(order.amount_inr);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(51, 65, 85);
    doc.text(`Taxable value: INR ${split.taxable.toFixed(2)}   GST ${GST_RATE_PERCENT}%: INR ${split.gst.toFixed(2)}   Seller GSTIN: ${meta.gstin}`, R, y, { align: "right" });
    y += 6;
  }
  y += 10;

  if (b.rdpPricing) {
    const p = b.rdpPricing;
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(51, 65, 85);
    for (const line of [
      `RDP location fee: ${pdfInr(p.locationTotal)} | Setup (one-time): ${pdfInr(p.setupFee)}`,
      `Term list-price adjustment: ${pdfInr(p.termPriceAdjustment ?? 0)} | Discount ${p.discountPercent}%: -${pdfInr(p.termDiscount)}`,
      `Recurring total: ${pdfInr(p.recurring)}`,
    ]) { doc.text(line, L, y); y += 14; }
    y += 8;
  }
  // ── Service / server block ──
  if (cred?.server_ip || cred?.nameservers?.length) {
    doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.8);
    doc.roundedRect(L, y, W, 62, 6, 6, "S");
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...BRAND_RGB);
    doc.text("SERVICE DETAILS", L + 12, y + 17);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(51, 65, 85);
    let sy = y + 32;
    if (cred?.server_ip) { doc.text(`Server IP: ${cred.server_ip}`, L + 12, sy); sy += 13; }
    if (cred?.nameservers?.length) doc.text(`Nameservers: ${cred.nameservers.join("  ·  ")}`, L + 12, sy);
    y += 78;
  }

  // ── Verification QR ──
  if (meta.qrDataUrl) {
    const qs = 84, qx = L, qy = 640;
    doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.8);
    doc.roundedRect(L, qy - 12, W, qs + 26, 6, 6, "S");
    try { doc.addImage(meta.qrDataUrl, "PNG", qx + 12, qy, qs, qs); } catch { /* ignore bad image */ }
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...BRAND_RGB);
    doc.text("SCAN TO VERIFY THIS RECEIPT", qx + 108, qy + 20);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(90, 105, 125);
    doc.text("Check live payment and activation status for this order.", qx + 108, qy + 34);
    if (meta.verifyUrl) {
      doc.setTextColor(...ACCENT_RGB);
      doc.textWithLink(meta.verifyUrl, qx + 108, qy + 48, { url: meta.verifyUrl });
    }
    doc.setTextColor(130, 143, 160); doc.setFontSize(7.5);
    doc.text(
      `Receipt version ${meta.version ?? 1}${meta.reason ? ` · ${meta.reason}` : ""}`,
      qx + 108, qy + 64,
    );
  }

  // ── Footer ──
  doc.setDrawColor(226, 232, 240); doc.line(L, 762, R, 762);
  drawLogo(doc, L + 9, 782, 8, ACCENT_RGB);
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...BRAND_RGB);
  doc.text(BRAND.legal, L + 24, 780);
  doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(130, 143, 160);
  doc.text(`Thank you for choosing HyperHost · Support: wa.me/${ADMIN_WA} · ${BRAND.email}`, L + 24, 791);
  doc.text("This is a computer-generated receipt and does not require a signature.", R, 791, { align: "right" });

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
