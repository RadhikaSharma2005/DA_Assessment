import type { Transaction } from "@/types/transaction";

/**
 * Coin earning rules.
 *
 * These constants are mirrored in the backend, which is the authority —
 * the API returns `coinsEarned` per transaction and the balance is derived
 * server-side. The rule lives here as well so the UI can explain it
 * ("you earn 1 coin per ₹100, up to 50 per payment") without a round trip.
 *
 * Never use this to compute a balance the user acts on. Display only.
 */

/** ₹100 spent earns 1 coin. */
export const RUPEES_PER_COIN = 100;

/**
 * A single payment earns at most 50 coins, so coins stop accruing above
 * ₹5,000. Without a cap, one large purchase could mint an unbounded
 * balance and the reward catalogue would be trivially exploitable.
 *
 * Recorded in ASSUMPTIONS.md — the brief specifies a cap but not its value.
 */
export const MAX_COINS_PER_TRANSACTION = 50;

/**
 * Coins earned by one transaction.
 *
 * Only successful payments earn. Pending payments have not settled and
 * failed ones never will, so both earn nothing.
 *
 * Rounds down: ₹912.62 earns 9 coins, not 9.13.
 */
export function coinsForTransaction(transaction: Transaction): number {
  if (transaction.status !== "SUCCESS") return 0;

  const earned = Math.floor(transaction.amount / RUPEES_PER_COIN);
  return Math.min(earned, MAX_COINS_PER_TRANSACTION);
}
