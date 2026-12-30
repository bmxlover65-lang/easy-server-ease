/** Owner-confirmed Windows RDP terms. Shared by checkout and server-side pricing. */
export const RDP_LOCATIONS = ["Europe", "USA"] as const;
export const RDP_OS_OPTIONS = ["Windows Server 2012R2", "Windows Server 2019", "Windows Server 2022"] as const;
export const RDP_TERMS = {
  monthly: { months: 1, setup: 99, discount: 0 },
  quarterly: { months: 3, setup: 49, discount: 0 },
  semiannually: { months: 6, setup: 0, discount: 0 },
  annually: { months: 12, setup: 0, discount: 5 },
  biennially: { months: 24, setup: 0, discount: 10 },
  triennially: { months: 36, setup: 0, discount: 10 },
} as const;
export type RdpCycle = keyof typeof RDP_TERMS;

export function rdpPrice(planMonthly: number, addonsMonthly: number, location: string, cycle: RdpCycle) {
  const term = RDP_TERMS[cycle];
  const locationMonthly = location === "USA" ? 500 : 0;
  const monthly = planMonthly + addonsMonthly + locationMonthly;
  // Supplier cost has not been confirmed as discounted: keep the existing
  // cost + INR 350 monthly net price, and disclose the adjusted term list price.
  const protectedRecurring = monthly * term.months;
  const recurringOriginal = term.discount ? Math.round(protectedRecurring / (1 - term.discount / 100)) : protectedRecurring;
  const termDiscount = Math.round(recurringOriginal * term.discount / 100);
  const recurring = recurringOriginal - termDiscount;
  return { months: term.months, locationMonthly, locationTotal: locationMonthly * term.months,
    monthly, recurringOriginal, discountPercent: term.discount, termDiscount, recurring,
    termPriceAdjustment: recurringOriginal - protectedRecurring, setupFee: term.setup, subtotal: recurring + term.setup };
}
