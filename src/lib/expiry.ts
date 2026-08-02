// Billing period helpers — a paid service stays usable only until its cycle ends.
// Once the period is over the order is treated as expired: credentials and
// server details are hidden until the customer renews.

export type BillableOrder = {
  status: string;
  billing: any;
  created_at: string;
  activated_at?: string | null;
};

/** Number of months covered by a billing cycle label. */
export function cycleMonths(cycle?: string | null): number {
  const c = String(cycle ?? "monthly").toLowerCase();
  if (c.startsWith("bi") || c.startsWith("2y") || c.includes("2 year")) return 24;
  if (c.startsWith("tri") || c.includes("3 year")) return 36;
  if (c.startsWith("ann") || c.startsWith("year")) return 12;
  if (c.startsWith("semi")) return 6;
  if (c.startsWith("quar")) return 3;
  return 1;
}

export type ServicePeriod = {
  start: Date;
  /** End of the paid period (renewal date). */
  end: Date;
  months: number;
  cycle: string;
  /** True when the paid period is over for a service that was activated. */
  isExpired: boolean;
  /** Whole days remaining (negative when overdue). */
  daysLeft: number;
  /** True when it ends within 7 days and is not expired yet. */
  isExpiringSoon: boolean;
  /** Status to render in the UI — "expired" overrides "active" once the period ends. */
  effectiveStatus: string;
};

export function servicePeriod(order: BillableOrder, now: Date = new Date()): ServicePeriod {
  const cycle = String(order.billing?.cycle ?? "monthly").toLowerCase();
  const months = cycleMonths(cycle);
  const start = new Date(order.activated_at ?? order.created_at);
  const end = new Date(start);
  end.setMonth(end.getMonth() + months);

  const msLeft = end.getTime() - now.getTime();
  const daysLeft = Math.ceil(msLeft / 86_400_000);
  const wasActive = order.status === "active";
  const isExpired =
    order.status === "expired" || (wasActive && msLeft <= 0);

  return {
    start,
    end,
    months,
    cycle,
    isExpired,
    daysLeft,
    isExpiringSoon: !isExpired && wasActive && daysLeft <= 7,
    effectiveStatus: isExpired ? "expired" : order.status,
  };
}

/** Credentials/server details may only be shown while the period is live. */
export function canShowCredentials(order: BillableOrder, now: Date = new Date()): boolean {
  const p = servicePeriod(order, now);
  return order.status === "active" && !p.isExpired;
}
