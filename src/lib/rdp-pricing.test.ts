import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { rdpPrice, RDP_TERMS, RDP_OS_OPTIONS, RDP_LOCATIONS } from "./rdp-pricing";
import { cycleMonths, servicePeriod } from "./expiry";

describe("owner-confirmed RDP checkout", () => {
  it("charges USA INR 500 each month and Europe no location fee", () => {
    assert.equal(rdpPrice(849, 0, "USA", "quarterly").locationTotal, 1500);
    assert.equal(rdpPrice(849, 0, "Europe", "quarterly").locationTotal, 0);
  });
  it("charges one-time setup INR 99 monthly and INR 49 quarterly", () => {
    assert.equal(rdpPrice(849, 0, "Europe", "monthly").subtotal, 948);
    assert.equal(rdpPrice(849, 0, "Europe", "quarterly").subtotal, 2596);
  });
  it("charges no setup fee for 6 months or longer", () => {
    for (const cycle of ["semiannually", "annually", "biennially", "triennially"] as const) {
      assert.equal(rdpPrice(849, 0, "Europe", cycle).setupFee, 0);
    }
  });
  it("discounts the 12-month recurring amount by 5 percent", () => {
    const p = rdpPrice(849, 0, "USA", "annually");
    assert.equal(p.recurringOriginal, 17040);
    assert.equal(p.termDiscount, 852);
    assert.equal(p.subtotal, 16188);
  });
  it("discounts 24 and 36 months by 10 percent", () => {
    assert.equal(rdpPrice(849, 0, "Europe", "biennially").subtotal, 20376);
    assert.equal(rdpPrice(849, 0, "Europe", "triennially").subtotal, 30564);
  });
  it("has no discount on 1, 3 or 6 months", () => {
    for (const c of ["monthly", "quarterly", "semiannually"] as const) assert.equal(RDP_TERMS[c].discount, 0);
  });
  it("includes paid add-ons in the recurring amount", () => {
    assert.equal(rdpPrice(849, 200, "USA", "monthly").subtotal, 1648);
  });
  it("offers the confirmed provider locations and Windows versions", () => {
    assert.deepEqual(RDP_LOCATIONS, ["Europe", "USA"]);
    assert.deepEqual(RDP_OS_OPTIONS, ["Windows Server 2012R2", "Windows Server 2019", "Windows Server 2022"]);
  });
  it("preserves INR 350 per month profit after every term discount", () => {
    for (const [cost, price] of [[499, 849], [999, 1349], [1899, 2249]] as const) {
      for (const cycle of Object.keys(RDP_TERMS) as (keyof typeof RDP_TERMS)[]) {
        const p = rdpPrice(price, 0, "Europe", cycle);
        assert.equal(p.recurring - cost * p.months, 350 * p.months);
      }
    }
  });
  it("keeps 24 and 36-month services valid for their full paid term", () => {
    assert.equal(cycleMonths("biennially"), 24);
    assert.equal(cycleMonths("triennially"), 36);
    const p = servicePeriod({ status: "active", created_at: "2026-01-01T00:00:00Z", billing: { cycle: "triennially" } }, new Date("2028-01-01"));
    assert.equal(p.isExpired, false);
    assert.equal(p.end.toISOString(), "2029-01-01T00:00:00.000Z");
  });
});
