/** Shared promo-code types + discount maths (used on client and server). */

export type PromoCode = {
  code: string;
  description: string | null;
  discount_type: "percent" | "flat";
  discount_value: number;
  max_discount_inr: number | null;
  min_amount_inr: number;
  category: "shared" | "cloud" | "vps" | null;
  max_uses: number | null;
  used_count: number;
  active: boolean;
  expires_at: string | null;
  created_at?: string;
  updated_at?: string;
};

export type AppliedPromo = {
  code: string;
  label: string;
  discountInr: number;
};

/** Discount in whole rupees for a given order amount. Never exceeds the amount. */
export function promoDiscount(promo: Pick<PromoCode, "discount_type" | "discount_value" | "max_discount_inr">, amountInr: number) {
  let off = promo.discount_type === "percent"
    ? Math.round((amountInr * promo.discount_value) / 100)
    : promo.discount_value;
  if (promo.max_discount_inr && off > promo.max_discount_inr) off = promo.max_discount_inr;
  return Math.max(0, Math.min(off, amountInr));
}

export function promoLabel(promo: Pick<PromoCode, "discount_type" | "discount_value">) {
  return promo.discount_type === "percent" ? `${promo.discount_value}% off` : `₹${promo.discount_value} off`;
}

/** Human-readable reason the code can't be used, or null when it is valid. */
export function promoRejection(
  promo: PromoCode,
  ctx: { amountInr: number; category: string | null },
): string | null {
  if (!promo.active) return "This code is no longer active.";
  if (promo.expires_at && new Date(promo.expires_at).getTime() < Date.now()) return "This code has expired.";
  if (promo.max_uses != null && promo.used_count >= promo.max_uses) return "This code has reached its usage limit.";
  if (promo.category && ctx.category && promo.category !== ctx.category) {
    return `This code only works on ${promo.category} plans.`;
  }
  if (ctx.amountInr < promo.min_amount_inr) {
    return `Minimum order of ₹${promo.min_amount_inr} required for this code.`;
  }
  return null;
}
