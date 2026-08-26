"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";

import { CategoryChart } from "@/components/analytics/CategoryChart";
import { ExpandButton } from "@/components/analytics/ExpandButton";
import { DemoTour, type DemoStep } from "./DemoTour";
import { MonthlyTrendChart } from "@/components/analytics/MonthlyTrendChart";
import { FilterBar } from "@/components/transactions/FilterBar";
import { TransactionDetail } from "@/components/transactions/TransactionDetail";
import { TransactionTable } from "@/components/transactions/TransactionTable";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Modal,
  Pagination,
  StatCard,
} from "@/components/ui";
import type { SortState } from "@/components/ui";
import {
  fetchCategorySpend,
  fetchFacets,
  fetchMonthlySpend,
  fetchSummary,
  fetchTransactions,
  serialiseFilters,
  serialiseQuery,
  type SortField,
  type TransactionQuery,
} from "@/lib/api/transactions";
import {
  formatCount,
  formatDate,
  formatMonthLabel,
  formatRupees,
} from "@/lib/format";
import type { Transaction } from "@/types/transaction";
import styles from "./DashboardView.module.css";

const PAGE_SIZE = 25;

/** No filters. A module constant so its identity is stable across renders. */
const NO_FILTERS: TransactionQuery = {};

/**
 * Colour is assigned by a category's position in the facets list, which
 * comes from the database sorted and does not change when filters do.
 *
 * Deriving it from the filtered result instead would re-rank the
 * categories on every filter change and repaint the survivors — which
 * reads as the data changing rather than the selection changing.
 */
function buildCategoryColours(categories: string[]): Map<string, string> {
  return new Map(
    categories.map((category, index) => [
      category,
      index < 8 ? `var(--chart-${index + 1})` : "var(--chart-other)",
    ]),
  );
}

/** The table's column ids, mapped onto the API's sort fields. */
const SORT_FIELD: Record<string, SortField> = {
  occurredAt: "occurredAt",
  amount: "amount",
  merchant: "merchant",
};

export function DashboardView() {
  const [filters, setFilters] = useState<TransactionQuery>(NO_FILTERS);
  const [sort, setSort] = useState<SortState>({
    columnId: "occurredAt",
    direction: "desc",
  });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Transaction | null>(null);

  /**
   * Which chart is open in the focused view, if any.
   *
   * Only the presentation changes — the expanded chart reads the same
   * filter state and writes back through the same callbacks, so filtering
   * from inside it updates the dashboard behind it. Closing reveals a view
   * that is already in step; there is nothing to apply or discard.
   */
  const [expandedChart, setExpandedChart] = useState<
    "category" | "monthly" | null
  >(null);

  const [isDemoRunning, setIsDemoRunning] = useState(false);

  /**
   * Everything below is derived from these three pieces of state and sent
   * to the server. Nothing is filtered, sorted or aggregated in the
   * browser — the 9,813 rows never leave Postgres, and only the current
   * page of 25 crosses the wire.
   */
  const listQuery = useMemo<TransactionQuery>(
    () => ({
      ...filters,
      sortBy: SORT_FIELD[sort.columnId] ?? "occurredAt",
      sortDir: sort.direction,
      page,
      pageSize: PAGE_SIZE,
    }),
    [filters, sort, page],
  );

  // The serialised query string doubles as the cache key: identical
  // queries share a cached result, and any change produces a new key.
  const filterKey = serialiseFilters(filters);

  const facets = useQuery({
    queryKey: ["transactions", "facets"],
    queryFn: ({ signal }) => fetchFacets(signal),
    // The distinct values only change on a re-seed.
    staleTime: Infinity,
  });

  const transactions = useQuery({
    queryKey: ["transactions", "list", serialiseQuery(listQuery)],
    queryFn: ({ signal }) => fetchTransactions(listQuery, signal),
    // Keeps the previous page on screen while the next one loads, so
    // paging does not flash an empty table.
    placeholderData: keepPreviousData,
  });

  const summary = useQuery({
    queryKey: ["analytics", "summary", filterKey],
    queryFn: ({ signal }) => fetchSummary(filters, signal),
    placeholderData: keepPreviousData,
  });

  const categorySpend = useQuery({
    queryKey: ["analytics", "by-category", filterKey],
    queryFn: ({ signal }) => fetchCategorySpend(filters, signal),
    placeholderData: keepPreviousData,
  });

  const monthlySpend = useQuery({
    queryKey: ["analytics", "monthly", filterKey],
    queryFn: ({ signal }) => fetchMonthlySpend(filters, signal),
    placeholderData: keepPreviousData,
  });

  const categoryColours = useMemo(
    () => buildCategoryColours(facets.data?.categories ?? []),
    [facets.data],
  );

  const categoryData = useMemo(
    () =>
      (categorySpend.data ?? []).map((row) => ({
        category: row.category,
        // Number() only here, at the point of plotting. The total was
        // summed exactly in Postgres; this is a display conversion, not
        // arithmetic on money.
        total: Number(row.total),
        count: row.transactionCount,
        share: row.share,
        color: categoryColours.get(row.category) ?? "var(--chart-other)",
      })),
    [categorySpend.data, categoryColours],
  );

  const monthData = useMemo(
    () =>
      (monthlySpend.data ?? []).map((row) => ({
        month: row.month,
        label: formatMonthLabel(row.month),
        total: Number(row.total),
        count: row.transactionCount,
      })),
    [monthlySpend.data],
  );

  /** Any filter change resets to page one — page 40 of 12 rows is empty. */
  const updateFilters = useCallback((next: TransactionQuery) => {
    setFilters(next);
    setPage(1);
  }, []);

  const changeSort = useCallback((next: SortState) => {
    setSort(next);
    // A new ordering makes the current page meaningless: page 4 of a date
    // sort has nothing to do with page 4 of an amount sort.
    setPage(1);
  }, []);

  const selectedCategory = filters.category?.[0] ?? null;

  const selectCategory = useCallback(
    (category: string | null) => {
      updateFilters({ ...filters, category: category ? [category] : [] });
    },
    [filters, updateFilters],
  );

  const selectedMonth = useMemo(() => {
    if (!filters.dateFrom || !filters.dateTo) return null;
    const month = filters.dateFrom.slice(0, 7);
    return filters.dateTo.startsWith(month) ? month : null;
  }, [filters.dateFrom, filters.dateTo]);

  const selectMonth = useCallback(
    (month: string | null) => {
      if (month === null) {
        updateFilters({ ...filters, dateFrom: null, dateTo: null });
        return;
      }
      const [year, monthNumber] = month.split("-").map(Number);
      // Day zero of the following month is the last day of this one, which
      // handles month lengths and leap years without a lookup table.
      const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
      updateFilters({
        ...filters,
        dateFrom: `${month}-01`,
        dateTo: `${month}-${String(lastDay).padStart(2, "0")}`,
      });
    },
    [filters, updateFilters],
  );

  /**
   * The walkthrough.
   *
   * Every step drives the real app — a real filter, a real sort, a real
   * request — rather than describing it. A caption cannot claim something
   * the dashboard is not actually doing, and the tour cannot go stale as
   * the app changes.
   *
   * `useMemo` keyed on the callbacks: the array is rebuilt when they
   * change identity, but not on every render.
   */
  const demoSteps = useMemo<DemoStep[]>(
    () => [
      {
        title: "9,813 transactions",
        body: "The whole dataset is in PostgreSQL. Twenty-five rows reach the browser at a time — never ten thousand.",
        apply: () => {
          updateFilters(NO_FILTERS);
          setSort({ columnId: "occurredAt", direction: "desc" });
        },
      },
      {
        title: "Sorting runs in the database",
        body: "Ordering by amount sorts all 9,813 rows, not the page on screen. The figure at the top is the true maximum.",
        apply: () => changeSort({ columnId: "amount", direction: "desc" }),
      },
      {
        title: "Filters combine",
        body: "Category, status, date and amount all apply together. Each one is a query parameter, so PostgreSQL does the work.",
        apply: () =>
          updateFilters({ category: ["Travel"], status: ["SUCCESS"] }),
        hold: 6000,
      },
      {
        title: "Charts and table stay in step",
        body: "The charts are filtered by the same selection. Click a slice and the table follows — it works both ways.",
        apply: () => updateFilters({ category: ["Groceries"] }),
        hold: 6000,
      },
      {
        title: "Search as you type",
        body: "Debounced, so six keystrokes send one request rather than six. It narrows whatever is already filtered.",
        apply: () => updateFilters({ category: ["Groceries"], search: "zepto" }),
        hold: 6000,
      },
      {
        title: "Coins are earned, then spent",
        body: "One coin per ₹100 on settled payments, capped at 50. Head to Rewards to redeem — including what happens when a redemption fails.",
        apply: () => updateFilters(NO_FILTERS),
      },
    ],
    [updateFilters, changeSort],
  );

  const meta = transactions.data?.meta;
  const isFetching =
    transactions.isFetching || summary.isFetching || categorySpend.isFetching;

  return (
    <div className={styles.root}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Overview</p>
          <h1 className={styles.title}>Your spending</h1>
          <p className={styles.subtitle}>
            {summary.data?.earliest && summary.data?.latest ? (
              <>
                {formatCount(summary.data.transactionCount)} payments between{" "}
                {formatDate(summary.data.earliest)} and{" "}
                {formatDate(summary.data.latest)}.
              </>
            ) : (
              "Your spending and rewards at a glance."
            )}
          </p>
        </div>

        {!isDemoRunning ? (
          <Button
            variant="secondary"
            onClick={() => setIsDemoRunning(true)}
            leadingIcon={
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <circle
                  cx="8"
                  cy="8"
                  r="6.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path d="M6.5 5.4l4.2 2.6-4.2 2.6V5.4Z" fill="currentColor" />
              </svg>
            }
          >
            Demo
          </Button>
        ) : null}
      </header>

      {/* --- Summary --- */}
      <section aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="srOnly">
          Summary
        </h2>

        <div className={styles.statGrid}>
          <StatCard
            label="Total spent"
            isLoading={summary.isPending}
            value={formatRupees(summary.data?.totalSpent ?? 0)}
            note={`${formatCount(summary.data?.settledCount ?? 0)} settled payments`}
          />
          <StatCard
            label="Transactions"
            isLoading={summary.isPending}
            value={formatCount(summary.data?.transactionCount ?? 0)}
            note="All statuses"
          />
          <StatCard
            label="Coins earned"
            accent="coin"
            isLoading={summary.isPending}
            value={formatCount(summary.data?.coinsEarned ?? 0)}
            note="1 coin per ₹100, capped at 50"
            accessory={
              <Badge tone="coin" size="sm">
                Rewards
              </Badge>
            }
          />
          <StatCard
            label="Average payment"
            isLoading={summary.isPending}
            value={formatRupees(summary.data?.averageTransaction ?? 0)}
            note="Settled payments only"
          />
        </div>
      </section>

      {/* --- Charts --- */}
      <section
        aria-labelledby="analytics-heading"
        className={styles.charts}
        data-pending={isFetching || undefined}
      >
        <h2 id="analytics-heading" className="srOnly">
          Spend analytics
        </h2>

        <Card padding="none">
          <CardHeader
            as="h3"
            title="Spend by category"
            description="Settled payments only. Click a slice to filter."
            action={
              <div className={styles.cardActions}>
                {selectedCategory ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => selectCategory(null)}
                  >
                    Clear
                  </Button>
                ) : null}
                <ExpandButton
                  chartName="Spend by category"
                  onClick={() => setExpandedChart("category")}
                />
              </div>
            }
          />
          <CardBody>
            <CategoryChart
              data={categoryData}
              isLoading={categorySpend.isPending}
              selectedCategory={selectedCategory}
              onSelectCategory={selectCategory}
            />
          </CardBody>
        </Card>

        <Card padding="none">
          <CardHeader
            as="h3"
            title="Monthly trend"
            description="Click a bar to filter to that month."
            action={
              <div className={styles.cardActions}>
                {selectedMonth ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => selectMonth(null)}
                  >
                    Clear
                  </Button>
                ) : null}
                <ExpandButton
                  chartName="Monthly trend"
                  onClick={() => setExpandedChart("monthly")}
                />
              </div>
            }
          />
          <CardBody>
            <MonthlyTrendChart
              data={monthData}
              isLoading={monthlySpend.isPending}
              selectedMonth={selectedMonth}
              onSelectMonth={selectMonth}
            />
          </CardBody>
        </Card>
      </section>

      {/* --- Transactions --- */}
      <section aria-labelledby="transactions-heading" className={styles.table}>
        <h2 id="transactions-heading" className={styles.sectionTitle}>
          Transactions
        </h2>

        <FilterBar
          filters={filters}
          onChange={updateFilters}
          categories={facets.data?.categories ?? []}
          resultCount={meta?.totalItems ?? 0}
          isLoading={facets.isPending}
        />

        <TransactionTable
          transactions={transactions.data?.items ?? []}
          sort={sort}
          onSortChange={changeSort}
          isLoading={transactions.isPending}
          error={transactions.error}
          onRetry={() => transactions.refetch()}
          onSelect={setSelected}
          selectedId={selected?.id ?? null}
        />

        {meta ? (
          <Pagination
            page={meta.page}
            pageSize={meta.pageSize}
            totalItems={meta.totalItems}
            onPageChange={setPage}
          />
        ) : null}
      </section>

      {/* Focused chart view. Reuses the same chart components at their
          expanded variant and the same filter callbacks, so it is a change
          of scale rather than a second implementation. */}
      <Modal
        isOpen={expandedChart !== null}
        onClose={() => setExpandedChart(null)}
        size="xl"
        title={
          expandedChart === "monthly" ? "Monthly trend" : "Spend by category"
        }
        description={
          expandedChart === "monthly"
            ? "Click a bar to filter the dashboard to that month."
            : "Click a slice or a row to filter the dashboard to that category."
        }
        footer={
          <>
            <p className={styles.focusMeta}>
              {formatCount(meta?.totalItems ?? 0)} transactions in view
            </p>
            {expandedChart === "category" && selectedCategory ? (
              <Button variant="secondary" onClick={() => selectCategory(null)}>
                Clear filter
              </Button>
            ) : null}
            {expandedChart === "monthly" && selectedMonth ? (
              <Button variant="secondary" onClick={() => selectMonth(null)}>
                Clear filter
              </Button>
            ) : null}
            <Button onClick={() => setExpandedChart(null)}>Done</Button>
          </>
        }
      >
        {expandedChart === "category" ? (
          <CategoryChart
            data={categoryData}
            variant="expanded"
            isLoading={categorySpend.isPending}
            selectedCategory={selectedCategory}
            onSelectCategory={selectCategory}
          />
        ) : null}

        {expandedChart === "monthly" ? (
          <MonthlyTrendChart
            data={monthData}
            variant="expanded"
            isLoading={monthlySpend.isPending}
            selectedMonth={selectedMonth}
            onSelectMonth={selectMonth}
          />
        ) : null}
      </Modal>

      {isDemoRunning ? (
        <DemoTour
          steps={demoSteps}
          onExit={() => {
            setIsDemoRunning(false);
            // Leave the dashboard as it was found rather than wherever
            // the tour stopped.
            updateFilters(NO_FILTERS);
            setSort({ columnId: "occurredAt", direction: "desc" });
          }}
        />
      ) : null}

      <Modal
        isOpen={selected !== null}
        onClose={() => setSelected(null)}
        title="Transaction detail"
        size="md"
      >
        {selected ? <TransactionDetail transaction={selected} /> : null}
      </Modal>
    </div>
  );
}
