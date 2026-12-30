import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PLANS } from "./plans";

describe("shared hosting monthly prices", () => {
  it("charges INR 100 for Gold cPanel", () => {
    assert.equal(PLANS.find((plan) => plan.id === "shared-gold")?.priceInr, 100);
  });

  it("charges INR 150 for Diamond cPanel", () => {
    assert.equal(PLANS.find((plan) => plan.id === "shared-diamond")?.priceInr, 150);
  });
});