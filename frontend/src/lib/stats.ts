import { coinsForTransaction } from "@/lib/coins";
import type { Transaction } from "@/types/transaction";

export interface TransactionSummary {
  /** Rupees. Successful payments only. */
  totalSpent: number;
  /** Every transaction, regardless of status. */
  transactionCount: number;
  /** Successful payments only. */
  settledCount: number;
  coinsEarned: number;
  /** Mean of settled payments. Zero when there are none. */
  averageTransaction: number;
}

/**
 * Derives the dashboard headline figures.
 *
 * TEMPORARY. This exists because the dashboard currently runs on mock
 * data. In the finished app these numbers come from the API already
 * computed, for two reasons:
 *
 *  1. Correctness. JavaScript has one number type and it is a float, so
 *     `912.62 + 486.00` is not exact. Postgres NUMERIC is. Summing on the
 *     server means the total is right.
 *  2. Completeness. These figures must describe all 10,000 transactions,
 *     not the ~50 rows the browser happens to be holding.
 *
 * Delete this once /api/v1/analytics/summary is live.
 */
export function summarise(transactions: Transaction[]): TransactionSummary {
  let totalSpent = 0;
  let settledCount = 0;
  let coinsEarned = 0;

  for (const transaction of transactions) {
    coinsEarned += coinsForTransaction(transaction);

    // Pending payments have not settled and failed ones never will, so
    // neither counts towards money actually spent.
    if (transaction.status === "SUCCESS") {
      totalSpent += transaction.amount;
      settledCount += 1;
    }
  }

  return {
    totalSpent,
    transactionCount: transactions.length,
    settledCount,
    coinsEarned,
    // Guard the divide: an empty list, or one with no settled payments,
    // would otherwise produce NaN and render as "₹NaN".
    averageTransaction: settledCount > 0 ? totalSpent / settledCount : 0,
  };
}
