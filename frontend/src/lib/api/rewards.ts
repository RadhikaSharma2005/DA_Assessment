import { ApiError } from "@/lib/api/errors";
import { REWARD_CATALOGUE, type Reward } from "@/lib/rewards";

/**
 * Rewards API client.
 *
 * Currently a mock that stands in for the FastAPI backend. It is written
 * against the real contract — same response shapes, same error codes, same
 * HTTP statuses — so replacing the bodies with `fetch` calls is the only
 * change needed. Nothing above this file knows the data is local.
 *
 * The status codes below mirror `backend/app/core/errors.py`:
 *
 *   404 REWARD_NOT_FOUND       the id does not exist
 *   409 REWARD_UNAVAILABLE     it exists but has been withdrawn
 *   422 INSUFFICIENT_BALANCE   well-formed request, impossible given state
 *   503 NETWORK_ERROR          could not reach the server
 */

export interface RedeemResult {
  redemptionId: string;
  rewardId: string;
  coinsSpent: number;
  /** The server's balance after the redemption — authoritative. */
  balanceAfter: number;
  redeemedAt: string;
}

/** Simulated round-trip latency, so loading states are actually visible. */
const LATENCY_MS = 700;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Demo switch. Lets the failure path be exercised from the UI without
 * editing code, which is the only way to show that the balance recovers.
 * Has no counterpart against the real API.
 */
let forceNextFailure: "network" | "insufficient" | null = null;

export function setForcedFailure(mode: "network" | "insufficient" | null) {
  forceNextFailure = mode;
}

export async function fetchRewards(): Promise<Reward[]> {
  await delay(LATENCY_MS / 2);
  return REWARD_CATALOGUE;
}

/**
 * Redeems a reward.
 *
 * Every check here is duplicated server-side in the real system, and the
 * server's answer wins. Client-side checks exist to keep the UI honest, not
 * to authorise anything — a user can always call the endpoint directly.
 */
export async function redeemReward(
  rewardId: string,
  currentBalance: number,
): Promise<RedeemResult> {
  await delay(LATENCY_MS);

  if (forceNextFailure === "network") {
    forceNextFailure = null;
    throw new ApiError(
      {
        code: "NETWORK_ERROR",
        message: "The server could not be reached.",
      },
      503,
    );
  }

  const reward = REWARD_CATALOGUE.find((r) => r.id === rewardId);

  if (!reward) {
    throw new ApiError(
      {
        code: "REWARD_NOT_FOUND",
        message: "No reward with that id.",
      },
      404,
    );
  }

  if (!reward.isAvailable) {
    throw new ApiError(
      {
        code: "REWARD_UNAVAILABLE",
        message: "This reward is not available for redemption.",
      },
      409,
    );
  }

  // The forced variant reuses the real branch so the UI cannot tell the
  // difference between a simulated and a genuine rejection.
  const balance = forceNextFailure === "insufficient" ? 0 : currentBalance;
  if (forceNextFailure === "insufficient") forceNextFailure = null;

  if (balance < reward.costCoins) {
    throw new ApiError(
      {
        code: "INSUFFICIENT_BALANCE",
        message: `Balance is ${balance}, this reward costs ${reward.costCoins}.`,
        details: {
          balance,
          required: reward.costCoins,
          shortfall: reward.costCoins - balance,
        },
      },
      422,
    );
  }

  return {
    // Deterministic rather than random: this module is imported by client
    // components, and a random id would differ between server render and
    // hydration.
    redemptionId: `rdm_${rewardId}_${balance}`,
    rewardId,
    coinsSpent: reward.costCoins,
    balanceAfter: balance - reward.costCoins,
    redeemedAt: new Date().toISOString(),
  };
}
