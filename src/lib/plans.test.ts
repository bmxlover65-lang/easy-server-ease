import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PLANS, AVAILABLE_PLANS, getAvailablePlan, getPlan, isWindowsVps, isSsdVps, isNvmeVps, validateWindowsVpsOs, hasWindowsVpsCredentials } from "./plans";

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
    const vps = AVAILABLE_PLANS.filter(isNvmeVps);
    assert.deepEqual(vps.map((p) => [p.name, p.specs.vcpu, p.specs.ramGb, p.specs.storageGb, p.priceInr]), expected);
  });
  it("keeps at least INR 500 margin even at the last verified Power rates", () => {
    for (const plan of AVAILABLE_PLANS.filter(isNvmeVps)) {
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

describe("three separate VPS lines", () => {
  it("sells SSD VPS as Linux plans at screenshot cost + INR 350", () => {
    const plans = AVAILABLE_PLANS.filter(isSsdVps);
    assert.deepEqual(plans.map(p => [p.name, p.specs.vcpu, p.specs.ramGb, p.specs.storageGb, p.specs.costInr, p.priceInr]), [
      ["VPS-SSD3", 2, 4, 40, 499, 849], ["VPS-SSD4", 4, 6, 100, 799, 1149], ["VPS-SSD5", 4, 8, 100, 999, 1349], ["VPS-SSD6", 6, 12, 200, 1899, 2249],
    ]);
    for (const p of plans) assert.equal(isWindowsVps(p), false);
  });
  it("sells Windows VPS / RDP with exactly INR 350 profit", () => {
    const plans = AVAILABLE_PLANS.filter(isWindowsVps);
    assert.deepEqual(plans.map(p => [p.name, p.specs.vcpu, p.specs.ramGb, p.specs.storageGb, p.specs.costInr, p.priceInr]), [
      ["VPS-F1", 2, 4, 40, 499, 849], ["VPS-F2", 4, 8, 60, 999, 1349], ["VPS-F3", 6, 16, 120, 1899, 2249],
    ]);
    for (const p of plans) assert.equal(p.priceInr - (p.specs.costInr ?? 0), 350);
  });
  it("keeps NVMe, SSD and Windows RDP apart", () => {
    assert.equal(AVAILABLE_PLANS.filter(isNvmeVps).length, 6);
    assert.equal(isWindowsVps(getPlan("nvme-offer-1")!), false);
    assert.equal(isSsdVps(getPlan("windows-rdp-f1")!), false);
  });
});

describe("Windows RDP setup safeguards", () => {
  const plan = getPlan("windows-rdp-f1")!;
  it("accepts Windows and rejects Linux for an SSD Windows order", () => {
    assert.equal(validateWindowsVpsOs(plan, "Windows 2022"), true);
    assert.equal(validateWindowsVpsOs(plan, "Ubuntu 24.04"), false);
    assert.equal(validateWindowsVpsOs(plan), false);
  });
  it("requires complete provider credentials before Windows activation", () => {
    const credentials = {serverIp:"192.0.2.1", username:"Administrator", password:"test-only-password", controlPanel:"RDP", loginUrl:"rdp://192.0.2.1:3389"};
    assert.equal(hasWindowsVpsCredentials(plan, credentials), true);
    assert.equal(hasWindowsVpsCredentials(plan), false);
    for (const key of Object.keys(credentials)) assert.equal(hasWindowsVpsCredentials(plan, {...credentials, [key]:""}), false);
  });
});

describe("Limitless cPanel", () => {
  it("is no longer on sale but stays readable for old orders", () => {
    assert.equal(AVAILABLE_PLANS.some((p) => p.id === "shared-limitless"), false);
    assert.equal(getPlan("shared-limitless")?.name, "Limitless cPanel");
  });
});
