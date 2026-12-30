import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { creditForUsdt, DEFAULT_USDT_RATE_INR, isBep20TxHash, rateFromSetting, USDT_BEP20_ADDRESS } from "./wallet";

describe("wallet credit", () => {
  it("credits ₹98 for each USDT by default", () => {
    assert.equal(DEFAULT_USDT_RATE_INR, 98);
    assert.equal(creditForUsdt(1), 98);
    assert.equal(creditForUsdt(10), 980);
    assert.equal(creditForUsdt(12.5), 1225);
  });
  it("drops fractions of a rupee and rejects bad amounts", () => {
    assert.equal(creditForUsdt(1.01), 98);
    assert.equal(creditForUsdt(0), 0);
    assert.equal(creditForUsdt(-5), 0);
  });
  it("uses the owner's saved rate when there is one", () => {
    assert.equal(rateFromSetting({ usdtRateInr: 101 }), 101);
    assert.equal(rateFromSetting({}), 98);
    assert.equal(rateFromSetting(null), 98);
  });
  it("receives USDT at the owner's BEP20 address", () => {
    assert.equal(USDT_BEP20_ADDRESS, "0x3f3867017dbb98585a2f27c0bf321ebceab66590");
  });
  it("accepts only real-looking BEP20 transaction hashes", () => {
    assert.equal(isBep20TxHash("0x" + "a".repeat(64)), true);
    assert.equal(isBep20TxHash("12345"), false);
    assert.equal(isBep20TxHash(USDT_BEP20_ADDRESS), false);
  });
});
