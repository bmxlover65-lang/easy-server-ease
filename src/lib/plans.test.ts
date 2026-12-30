import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PLANS, AVAILABLE_PLANS, getAvailablePlan, getPlan } from "./plans";

describe("shared hosting monthly prices", () => {
  it("charges INR 100 for Gold cPanel", () => {
    assert.equal(PLANS.find((plan) => plan.id === "shared-gold")?.priceInr, 100);
  });

  it("charges INR 150 for Diamond cPanel", () => {
    assert.equal(PLANS.find((plan) => plan.id === "shared-diamond")?.priceInr, 150);
  });
});

describe("current NVMe VPS catalog", () => {
  const expected = [
    ["VPS-NVMe1", 2, 4, 40, 950],
    ["VPS-NVMe1.5", 4, 6, 100, 1260],
    ["VPS-NVMe2", 4, 8, 100, 1410],
    ["VPS-NVMe3", 6, 12, 100, 1820],
    ["VPS-NVMe4", 8, 24, 150, 2860],
    ["VPS-NVMe5", 12, 48, 200, 4910],
  ] as const;
  it("sells only the six screenshot configurations", () => {
    const vps = AVAILABLE_PLANS.filter((plan) => plan.category === "vps");
    assert.deepEqual(vps.map((p) => [p.name, p.specs.vcpu, p.specs.ramGb, p.specs.storageGb, p.priceInr]), expected);
  });
  it("keeps at least INR 500 margin even at the last verified Power rates", () => {
    for (const plan of AVAILABLE_PLANS.filter((p) => p.category === "vps")) {
      const cost = (plan.specs.vcpu ?? 0) * 58 + (plan.specs.ramGb ?? 0) * 74 + (plan.specs.storageGb ?? 0) * 0.79;
      assert.ok(plan.priceInr - cost >= 500, plan.name);
    }
  });
  it("preserves historical plans but rejects them for new purchases", () => {
    assert.equal(getPlan("nvme-vps-48gb")?.specs.ramGb, 64);
    assert.equal(getAvailablePlan("nvme-vps-48gb"), undefined);
    assert.equal(getAvailablePlan("amd-1"), undefined);
    assert.equal(getAvailablePlan("nvme-offer-5")?.specs.ramGb, 48);
  });
});
