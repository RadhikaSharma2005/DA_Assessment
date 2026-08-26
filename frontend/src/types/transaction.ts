/**
 * Mirrors the shape of the seed dataset.
 *
 * Field names are camelCase here while the raw JSON and the Postgres
 * columns are snake_case. That translation happens once, in the backend's
 * response models — never scattered through the frontend.
 */

export type TransactionStatus = "SUCCESS" | "PENDING" | "FAILED";

export interface Transaction {
  id: string;

  /**
   * ISO 8601, UTC. Kept as a string because JSON has no date type — parse
   * with `new Date(...)` only at the point of formatting.
   */
  timestamp: string;

  merchant: string;
  category: string;

  /**
   * Rupees, to two decimal places.
   *
   * Stored as NUMERIC in Postgres so sums are exact. It arrives here as a
   * JavaScript number, which is a float — fine for display, but never sum
   * a column of these in the browser. Totals come from the API already
   * computed.
   */
  amount: number;

  currency: string;
  status: TransactionStatus;
  paymentMethod: string;
}

/**
 * Adds the fields the API derives on top of the raw record. The coin value
 * is computed server-side so the client and server can never disagree
 * about a balance.
 */
export interface TransactionWithRewards extends Transaction {
  coinsEarned: number;
}
