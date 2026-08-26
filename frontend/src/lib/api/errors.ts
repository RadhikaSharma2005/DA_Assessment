/**
 * The client half of the API's error contract.
 *
 * The backend returns every expected failure in one envelope:
 *
 *   { "error": { "code": "INSUFFICIENT_BALANCE", "message": "...",
 *                "details": { "balance": 120, "required": 400 } } }
 *
 * Branching on `code` rather than on the message means the UI never
 * string-matches human text, and copy can change without breaking logic.
 */

export type ApiErrorCode =
  | "INSUFFICIENT_BALANCE"
  | "REWARD_NOT_FOUND"
  | "REWARD_UNAVAILABLE"
  | "VALIDATION_ERROR"
  | "NETWORK_ERROR"
  | "INTERNAL_ERROR";

export interface ApiErrorPayload {
  code: ApiErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details: Record<string, unknown>;

  constructor(payload: ApiErrorPayload, status: number) {
    super(payload.message);
    this.name = "ApiError";
    this.code = payload.code;
    this.status = status;
    this.details = payload.details ?? {};
  }

  /**
   * Whether retrying the same request could plausibly succeed.
   *
   * A network blip or a 500 is worth another attempt. Too few coins, or a
   * reward that does not exist, will fail identically every time — offering
   * "Try again" there would be a lie.
   */
  get isRetryable(): boolean {
    return this.code === "NETWORK_ERROR" || this.code === "INTERNAL_ERROR";
  }
}

/** Narrows an unknown catch value. */
export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Copy for each failure, written for the person who hit it. */
export function describeError(error: unknown): {
  title: string;
  message: string;
} {
  if (!isApiError(error)) {
    return {
      title: "Something went wrong",
      message: "An unexpected error occurred. Your coins have not been spent.",
    };
  }

  switch (error.code) {
    case "INSUFFICIENT_BALANCE": {
      const shortfall = error.details.shortfall;
      return {
        title: "Not enough coins",
        message:
          typeof shortfall === "number"
            ? `You need ${shortfall.toLocaleString("en-IN")} more coins for this reward.`
            : error.message,
      };
    }
    case "REWARD_NOT_FOUND":
      return {
        title: "Reward unavailable",
        message: "This reward no longer exists. Your coins have not been spent.",
      };
    case "REWARD_UNAVAILABLE":
      return {
        title: "Out of stock",
        message:
          "This reward has been withdrawn. Your coins have not been spent.",
      };
    case "NETWORK_ERROR":
      return {
        title: "Connection lost",
        message:
          "We could not reach the server. Your coins have not been spent.",
      };
    default:
      return {
        title: "Redemption failed",
        message: `${error.message} Your coins have not been spent.`,
      };
  }
}
