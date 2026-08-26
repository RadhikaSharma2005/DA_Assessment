/**
 * Mirrors the API's response shape exactly.
 *
 * Field names are camelCase here and snake_case in Postgres. That
 * translation happens once, in the backend's Pydantic response models,
 * and never in the frontend.
 */

export type TransactionStatus = "SUCCESS" | "PENDING" | "FAILED";

export interface Transaction {
  id: string;

  /** ISO 8601, UTC. Parse with `new Date(...)` only when formatting. */
  occurredAt: string;

  merchant: string;
  category: string;

  /**
   * A STRING, not a number, and deliberately so.
   *
   * Postgres stores this as NUMERIC and Pydantic serialises Decimal as a
   * JSON string to preserve it exactly. Typing it as `string` means
   * TypeScript rejects `a.amount + b.amount` — which is the point. Money
   * is never summed in the browser; every total comes from the API,
   * computed in Postgres where the arithmetic is exact.
   *
   * Use the helpers in lib/format.ts to display it.
   */
  amount: string;

  currency: string;
  status: TransactionStatus;
  paymentMethod: string;

  /** Computed by the database, from a generated column. */
  coinsEarned: number;
}

/** Wrapper returned by every paginated endpoint. */
export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  /** Rows matching the filters across every page, not the page length. */
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

/**
 * The distinct values actually present in the data.
 *
 * Read from the database rather than hardcoded, so a filter dropdown can
 * never offer an option that matches nothing — and never miss one that
 * appears after a re-seed.
 */
export interface TransactionFacets {
  categories: string[];
  statuses: TransactionStatus[];
  paymentMethods: string[];
  minAmount: string;
  maxAmount: string;
  earliest: string | null;
  latest: string | null;
  totalTransactions: number;
}

/* --- Analytics ---------------------------------------------------- */

export interface CategorySpend {
  category: string;
  total: string;
  transactionCount: number;
  /** Fraction of the grand total, 0 to 1. */
  share: number;
}

export interface MonthlySpend {
  /** YYYY-MM. */
  month: string;
  total: string;
  transactionCount: number;
}

export interface SpendSummary {
  totalSpent: string;
  transactionCount: number;
  settledCount: number;
  averageTransaction: string;
  coinsEarned: number;
  earliest: string | null;
  latest: string | null;
}
