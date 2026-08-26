import { apiFetch, buildQuery } from "@/lib/api/client";
import type {
  CategorySpend,
  MonthlySpend,
  Page,
  SpendSummary,
  Transaction,
  TransactionFacets,
  TransactionStatus,
} from "@/types/transaction";

/**
 * The transaction and analytics endpoints.
 *
 * Filtering, sorting and pagination are query parameters, not array
 * operations — Postgres does the work and only the requested page crosses
 * the wire.
 */

export type SortField = "occurredAt" | "amount" | "merchant";
export type SortDirection = "asc" | "desc";

/** Mirrors the API's query parameters one-to-one. */
export interface TransactionQuery {
  search?: string;
  category?: string[];
  status?: TransactionStatus[];
  dateFrom?: string | null;
  dateTo?: string | null;
  amountMin?: number | null;
  amountMax?: number | null;
  sortBy?: SortField;
  sortDir?: SortDirection;
  page?: number;
  pageSize?: number;
}

/**
 * Serialises a query for the URL.
 *
 * Also used as the React Query cache key, so two identical queries share
 * one cached result and a changed filter produces a different key.
 */
export function serialiseQuery(query: TransactionQuery): string {
  return buildQuery({
    search: query.search,
    category: query.category,
    status: query.status,
    dateFrom: query.dateFrom,
    dateTo: query.dateTo,
    amountMin: query.amountMin,
    amountMax: query.amountMax,
    sortBy: query.sortBy,
    sortDir: query.sortDir,
    page: query.page,
    pageSize: query.pageSize,
  });
}

/** Only the filter half — the analytics endpoints ignore sort and paging. */
export function serialiseFilters(query: TransactionQuery): string {
  return buildQuery({
    search: query.search,
    category: query.category,
    status: query.status,
    dateFrom: query.dateFrom,
    dateTo: query.dateTo,
    amountMin: query.amountMin,
    amountMax: query.amountMax,
  });
}

export function fetchTransactions(
  query: TransactionQuery,
  signal?: AbortSignal,
): Promise<Page<Transaction>> {
  return apiFetch(`/transactions${serialiseQuery(query)}`, { signal });
}

export function fetchTransaction(
  id: string,
  signal?: AbortSignal,
): Promise<Transaction> {
  return apiFetch(`/transactions/${encodeURIComponent(id)}`, { signal });
}

export function fetchFacets(signal?: AbortSignal): Promise<TransactionFacets> {
  return apiFetch("/transactions/facets", { signal });
}

export function fetchSummary(
  query: TransactionQuery,
  signal?: AbortSignal,
): Promise<SpendSummary> {
  return apiFetch(`/analytics/summary${serialiseFilters(query)}`, { signal });
}

export function fetchCategorySpend(
  query: TransactionQuery,
  signal?: AbortSignal,
): Promise<CategorySpend[]> {
  return apiFetch(`/analytics/by-category${serialiseFilters(query)}`, { signal });
}

export function fetchMonthlySpend(
  query: TransactionQuery,
  signal?: AbortSignal,
): Promise<MonthlySpend[]> {
  return apiFetch(`/analytics/monthly${serialiseFilters(query)}`, { signal });
}
