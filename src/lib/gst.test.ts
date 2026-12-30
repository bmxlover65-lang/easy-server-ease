import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { gstIncluded, gstinFromSetting, isValidGstin } from "./gst";
import { buildMonthlyBooks } from "./billbook";

describe("18% GST included in the price", () => {
  it("splits the paid amount without changing it", () => {
    assert.deepEqual(gstIncluded(118), { taxable: 100, gst: 18 });
    const { taxable, gst } = gstIncluded(950);
    assert.equal(gst, 144.92);
    assert.equal(Math.round((taxable + gst) * 100), 95000);
  });
  it("recognises a GST number", () => {
    assert.equal(isValidGstin("27AAPFU0939F1ZV"), true);
    assert.equal(isValidGstin("12345"), false);
    assert.equal(gstinFromSetting({ gstin: "not-a-gstin" }), "");
  });
  it("shows GST on every bill only when a GST number is saved", () => {
    const order = { id: "a", plan_id: "shared-gold", status: "active", amount_inr: 118, billing: {}, created_at: "2026-09-01T10:00:00Z", activated_at: "2026-09-01T10:00:00Z" };
    assert.equal(buildMonthlyBooks([order], [])[0]!.lines[0]!.gst, 0);
    const withGst = buildMonthlyBooks([order], [], { gstin: "27AAPFU0939F1ZV" });
    assert.equal(withGst[0]!.lines[0]!.gst, 18);
    assert.equal(withGst[0]!.lines[0]!.total, 118);
    assert.equal(withGst[0]!.gst, 18);
  });
});
