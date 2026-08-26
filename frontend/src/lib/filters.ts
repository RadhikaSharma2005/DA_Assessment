import type { Transaction, TransactionStatus } from "@/types/transaction";

/**
 * The complete filter state for the transaction list.
 *
 * Every field is combinable — the brief requires category, date range,
 * amount range and status to work together, plus live merchant search.
 *
 * This shape maps one-to-one onto the API's query parameters, so moving
 * from client-side filtering to server-side is a change of transport, not
 * a change of model.
 */
export interface TransactionFilters {
  /** Matched against merchant name, case-insensitive, as the user types. */
  search: string;
  /** Empty means "all categories". */
  categories: string[];
  /** Empty means "all statuses". */
  statuses: TransactionStatus[];
  /** ISO date (YYYY-MM-DD) or null for unbounded. */
  dateFrom: string | null;
  dateTo: string | null;
  /** Rupees, or null for unbounded. */
  amountMin: number | null;
  amountMax: number | null;
}

export const EMPTY_FILTERS: TransactionFilters = {
  search: "",
  categories: [],
  statuses: [],
  dateFrom: null,
  dateTo: null,
  amountMin: null,
  amountMax: null,
};

/** True when nothing is narrowing the list. Drives the "Clear" button. */
export function hasActiveFilters(filters: TransactionFilters): boolean {
  return (
    filters.search.trim() !== "" ||
    filters.categories.length > 0 ||
    filters.statuses.length > 0 ||
    filters.dateFrom !== null ||
    filters.dateTo !== null ||
    filters.amountMin !== null ||
    filters.amountMax !== null
  );
}

/** How many filters are narrowing the list, for the badge on the toggle. */
export function countActiveFilters(filters: TransactionFilters): number {
  let count = 0;
  if (filters.search.trim() !== "") count += 1;
  if (filters.categories.length > 0) count += 1;
  if (filters.statuses.length > 0) count += 1;
  if (filters.dateFrom !== null || filters.dateTo !== null) count += 1;
  if (filters.amountMin !== null || filters.amountMax !== null) count += 1;
  return count;
}

/**
 * Applies every active filter.
 *
 * TEMPORARY — this runs in the browser only because the app is still on
 * mock data. Against the real dataset this work belongs in Postgres: the
 * browser should never hold 10,000 rows in order to discard most of them.
 * The predicate order below (cheapest test first) is a micro-optimisation
 * that stops mattering entirely once the database does the filtering.
 */
export function applyFilters(
  transactions: Transaction[],
  filters: TransactionFilters,
): Transaction[] {
  const search = filters.search.trim().toLowerCase();
  const categories = new Set(filters.categories);
  const statuses = new Set(filters.statuses);

  return transactions.filter((transaction) => {
    // Set lookups are constant-time, so these come before string work.
    if (statuses.size > 0 && !statuses.has(transaction.status)) return false;
    if (categories.size > 0 && !categories.has(transaction.category)) {
      return false;
    }

    if (filters.amountMin !== null && transaction.amount < filters.amountMin) {
      return false;
    }
    if (filters.amountMax !== null && transaction.amount > filters.amountMax) {
      return false;
    }

    if (filters.dateFrom !== null || filters.dateTo !== null) {
      // Comparing the YYYY-MM-DD prefix as text works because ISO 8601 is
      // lexicographically ordered, and it avoids constructing Date objects
      // for every row on every keystroke.
      const day = transaction.timestamp.slice(0, 10);
      if (filters.dateFrom !== null && day < filters.dateFrom) return false;
      if (filters.dateTo !== null && day > filters.dateTo) return false;
    }

    if (search !== "" && !transaction.merchant.toLowerCase().includes(search)) {
      return false;
    }

    return true;
  });
}

/**
 * Orders transactions.
 *
 * Must run over the whole filtered set *before* pagination. Sorting a page
 * after slicing would only reorder the rows already on screen, so "sort by
 * amount" would show the largest values on page one rather than the
 * largest overall.
 *
 * TEMPORARY, like `applyFilters` — this becomes an ORDER BY once the API
 * is connected, and Postgres orders all 10,000 rows using the indexes on
 * `timestamp` and `amount`.
 */
export function sortTransactions(
  transactions: Transaction[],
  sort: { columnId: string; direction: "asc" | "desc" },
): Transaction[] {
  const factor = sort.direction === "asc" ? 1 : -1;

  // Copy first: Array.prototype.sort mutates, and mutating the array a
  // useMemo upstream is holding would corrupt its cached value.
  const copy = [...transactions];

  copy.sort((a, b) => {
    switch (sort.columnId) {
      case "amount":
        return (a.amount - b.amount) * factor;
      case "timestamp":
        // ISO 8601 is lexicographically ordered, so comparing the strings
        // is correct and avoids constructing two Date objects per
        // comparison — roughly 20,000 allocations over a 10,000-row sort.
        return a.timestamp.localeCompare(b.timestamp) * factor;
      case "merchant":
        return a.merchant.localeCompare(b.merchant) * factor;
      default:
        return 0;
    }
  });

  return copy;
}
