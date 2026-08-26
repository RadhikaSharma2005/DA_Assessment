import { apiFetch } from "@/lib/api/client";

/**
 * The reward catalogue, coin balance and redemption endpoints.
 *
 * This replaced a mock client of the same shape. Because that mock was
 * written against the real contract — same fields, same error codes, same
 * statuses — swapping it out changed only this file.
 */

export type RewardKind = "voucher" | "cashback" | "subscription";

export interface Reward {
  id: string;
  name: string;
  description: string;
  kind: RewardKind;
  costCoins: number;
  /** A string: NUMERIC in Postgres, never summed in the browser. */
  valueRupees: string;
  /** Conditions attached to the reward, shown before confirming. */
  terms: string;
  /** Days it stays usable. Null means it does not expire. */
  validityDays: number | null;
  isAvailable: boolean;
}

export interface Balance {
  balance: number;
  coinsEarned: number;
  coinsSpent: number;
  redemptionCount: number;
}

export interface RedeemResult {
  id: string;
  rewardId: string;
  rewardName: string;
  coinsSpent: number;
  redeemedAt: string;
  /** The server's figure. Authoritative — replaces the optimistic value. */
  balanceAfter: number;
}

export const REWARD_KIND_LABEL: Record<RewardKind, string> = {
  voucher: "Voucher",
  cashback: "Cashback",
  subscription: "Subscription",
};

export function fetchRewards(signal?: AbortSignal): Promise<Reward[]> {
  return apiFetch("/rewards", { signal });
}

export function fetchBalance(signal?: AbortSignal): Promise<Balance> {
  return apiFetch("/rewards/balance", { signal });
}

export function redeemReward(rewardId: string): Promise<RedeemResult> {
  return apiFetch("/rewards/redeem", {
    method: "POST",
    body: JSON.stringify({ rewardId }),
  });
}

/**
 * Demo affordance. Sends a reward id that does not exist, so the server
 * answers with a genuine 404 REWARD_NOT_FOUND.
 *
 * A real request and a real error response, rather than a fake one — which
 * means it exercises the actual rollback path. The brief requires that a
 * failed redemption leave the balance correct, and a recovery path that
 * cannot be demonstrated is indistinguishable from one that does not work.
 */
export function redeemNonexistentReward(): Promise<RedeemResult> {
  return redeemReward("rw_this_does_not_exist");
}
