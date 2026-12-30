import { describe, expect, it } from "vitest";
import { creditForUsdt, DEFAULT_USDT_RATE_INR, isBep20TxHash, rateFromSetting, USDT_BEP20_ADDRESS } from "./wallet";

describe("wallet credit", () => {
  it("credits ₹98 for each USDT by default", () => {
    expect(DEFAULT_USDT_RATE_INR).toBe(98);
    expect(creditForUsdt(1)).toBe(98);
    expect(creditForUsdt(10)).toBe(980);
    expect(creditForUsdt(12.5)).toBe(1225);
  });
  it("drops fractions of a rupee and rejects bad amounts", () => {
    expect(creditForUsdt(1.01)).toBe(98);
    expect(creditForUsdt(0)).toBe(0);
    expect(creditForUsdt(-5)).toBe(0);
  });
  it("uses the owner's saved rate when there is one", () => {
    expect(rateFromSetting({ usdtRateInr: 101 })).toBe(101);
    expect(rateFromSetting({})).toBe(98);
    expect(rateFromSetting(null)).toBe(98);
  });
  it("receives USDT at the owner's BEP20 address", () => {
    expect(USDT_BEP20_ADDRESS).toBe("0x3f3867017dbb98585a2f27c0bf321ebceab66590");
  });
  it("accepts only real-looking BEP20 transaction hashes", () => {
    expect(isBep20TxHash("0x" + "a".repeat(64))).toBe(true);
    expect(isBep20TxHash("12345")).toBe(false);
    expect(isBep20TxHash(USDT_BEP20_ADDRESS)).toBe(false);
  });
});
