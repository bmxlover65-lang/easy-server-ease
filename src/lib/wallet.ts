/** Wallet credit: customers top up with USDT on BNB Smart Chain (BEP20). */
export const USDT_BEP20_ADDRESS = "0x3f3867017dbb98585a2f27c0bf321ebceab66590";
export const USDT_NETWORK = "BEP20";
/** Rupees credited per 1 USDT unless the owner saves another rate in the admin panel. */
export const DEFAULT_USDT_RATE_INR = 98;
export const MIN_TOPUP_USDT = 1;
export const MAX_TOPUP_USDT = 50000;

export const WALLET_SETTINGS_KEY = "wallet";
export const PROOF_BUCKET = "payment-proofs";

/** Whole rupees credited for a USDT amount; fractions of a rupee are dropped. */
export function creditForUsdt(amountUsdt: number, rateInr: number = DEFAULT_USDT_RATE_INR): number {
  if (!Number.isFinite(amountUsdt) || !Number.isFinite(rateInr) || amountUsdt <= 0 || rateInr <= 0) return 0;
  return Math.floor(Math.round(amountUsdt * 100) * rateInr / 100);
}

/** A BNB Smart Chain transaction hash: 0x followed by 64 hex characters. */
export function isBep20TxHash(value: string): boolean {
  return /^0x[a-fA-F0-9]{64}$/.test(value.trim());
}

export function rateFromSetting(value: unknown): number {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>)["usdtRateInr"] : undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_USDT_RATE_INR;
}
