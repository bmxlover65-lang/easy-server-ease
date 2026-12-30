/** GST is already inside the price the customer pays; bills only show the split. */
export const GST_RATE_PERCENT = 18;
export const TAX_SETTINGS_KEY = "tax";

/** Splits a GST-inclusive amount into taxable value and the 18% GST inside it. */
export function gstIncluded(totalInr: number): { taxable: number; gst: number } {
  if (!Number.isFinite(totalInr) || totalInr <= 0) return { taxable: 0, gst: 0 };
  const gst = Math.round((totalInr * GST_RATE_PERCENT) / (100 + GST_RATE_PERCENT) * 100) / 100;
  return { taxable: Math.round((totalInr - gst) * 100) / 100, gst };
}

/** 15-character Indian GST registration number. */
export function isValidGstin(value: string): boolean {
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value.trim().toUpperCase());
}

export function gstinFromSetting(value: unknown): string {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>)["gstin"] : "";
  const s = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return isValidGstin(s) ? s : "";
}
