"use client";

import { useCallback, useMemo, useState, useTransition } from "react";

import { CategoryChart } from "@/components/analytics/CategoryChart";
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
import { colorByCategory, spendByCategory, spendByMonth } from "@/lib/analytics";
import {
  applyFilters,
  EMPTY_FILTERS,
  sortTransactions,
  type TransactionFilters,
} from "@/lib/filters";
import { formatRupees } from "@/lib/format";
import { summarise } from "@/lib/stats";
import type { Transaction } from "@/types/transaction";
import styles from "./DashboardView.module.css";

const PAGE_SIZE = 25;

export interface DashboardViewProps {
  transactions: Transaction[];
  categories: string[];
}

/**
 * Holds all dashboard state and derives everything else from it.
 *
 * One state owner means the charts, the stat cards, the table and the
 * pagination can never disagree about what is being shown. The filters are
 * the single source of truth; every other value on the page is computed
 * from them.
 *
 * The relationship between charts and table is two-way: clicking a slice
 * writes a category filter, and any filter change re-derives the charts.
 * That falls out of deriving both from the same state rather than being
 * wired up as a special case.
 */
export function DashboardView({ transactions, categories }: DashboardViewProps) {
  const [filters, setFilters] = useState<TransactionFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortState>({
    columnId: "timestamp",
    direction: "desc",
  });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Transaction | null>(null);

  /**
   * Colour is keyed to category identity, taken from the *unfiltered*
   * data. Deriving it from the filtered set would re-rank the categories
   * on every filter change and repaint the survivors — which reads as the
   * data changing rather than the selection changing.
   */
  const categoryColors = useMemo(
    () => colorByCategory(transactions),
    [transactions],
  );

  const filtered = useMemo(
    () => applyFilters(transactions, filters),
    [transactions, filters],
  );

  const summary = useMemo(() => summarise(filtered), [filtered]);

  const categoryData = useMemo(() => {
    // Re-apply the stable colour so slices keep their hue under filtering.
    return spendByCategory(filtered).map((datum) => ({
      ...datum,
      color: categoryColors.get(datum.category) ?? datum.color,
    }));
  }, [filtered, categoryColors]);

  const monthData = useMemo(() => spendByMonth(filtered), [filtered]);

  /**
   * Order matters: filter, then sort the whole result set, then slice.
   *
   * Sorting after slicing would only reorder the 25 rows already on screen,
   * so "sort by amount descending" would show the largest values *on page
   * one* rather than the largest overall.
   *
   * Kept as its own memo so paging does not re-sort — changing page reuses
   * this array and only the slice below recomputes.
   */
  const sorted = useMemo(
    () => sortTransactions(filtered, sort),
    [filtered, sort],
  );

  const pageRows = useMemo(
    () => sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [sorted, page],
  );

  /**
   * Filtering re-derives both charts, the stat cards, the sort and the
   * page. Over 10,000 rows that is enough work to drop a frame.
   *
   * `startTransition` marks it as non-urgent, so React renders it at low
   * priority and can interrupt it if something more urgent arrives — a
   * keystroke in the search box, a click elsewhere. The old view stays on
   * screen and interactive while the new one is prepared, instead of the
   * main thread locking up mid-update.
   */
  const [isFiltering, startTransition] = useTransition();

  /**
   * Any filter change resets to page one. Without this, filtering from
   * 10,000 rows down to 12 while on page 40 would leave the user staring
   * at an empty table that looks broken.
   */
  const updateFilters = useCallback((next: TransactionFilters) => {
    startTransition(() => {
      setFilters(next);
      setPage(1);
    });
  }, []);

  /**
   * Defined with useCallback, not inline.
   *
   * TransactionTable and both charts are memoised. A new function identity
   * on every render would defeat that entirely — memo compares props by
   * reference, and an inline arrow is a different reference each time.
   */
  const changeSort = useCallback((next: SortState) => {
    setSort(next);
    // A new ordering makes the current page meaningless: page 4 of a date
    // sort has nothing to do with page 4 of an amount sort.
    setPage(1);
  }, []);

  const selectedCategory = filters.categories[0] ?? null;

  /** Chart clicks write into the same filter state the FilterBar owns. */
  const selectCategory = useCallback(
    (category: string | null) => {
      updateFilters({
        ...filters,
        categories: category ? [category] : [],
      });
    },
    [filters, updateFilters],
  );

  /**
   * A month bar maps onto the date range. Deriving the last day from the
   * next month's day zero handles month lengths and leap years without a
   * lookup table.
   */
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
      const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

      updateFilters({
        ...filters,
        dateFrom: `${month}-01`,
        dateTo: `${month}-${String(lastDay).padStart(2, "0")}`,
      });
    },
    [filters, updateFilters],
  );

  return (
    <div className={styles.root}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>
            Your spending and rewards at a glance.
          </p>
        </div>
      </header>

      {/* --- Summary --- */}
      <section aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="srOnly">
          Summary
        </h2>

        <div className={styles.statGrid}>
          <StatCard
            label="Total spent"
            value={formatRupees(summary.totalSpent)}
            note={`${summary.settledCount} settled payments`}
          />
          <StatCard
            label="Transactions"
            value={summary.transactionCount.toLocaleString("en-IN")}
            note="All statuses"
          />
          <StatCard
            label="Coins earned"
            value={summary.coinsEarned.toLocaleString("en-IN")}
            note="1 coin per ₹100, capped at 50"
            accessory={
              <Badge tone="coin" size="sm">
                Rewards
              </Badge>
            }
          />
          <StatCard
            label="Average payment"
            value={formatRupees(summary.averageTransaction)}
            note="Settled payments only"
          />
        </div>
      </section>

      {/* --- Charts --- */}
      <section
        aria-labelledby="analytics-heading"
        className={styles.charts}
        // Dimmed while a filter transition renders, so the view reads as
        // "updating" rather than as stale.
        data-pending={isFiltering || undefined}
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
              selectedCategory ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => selectCategory(null)}
                >
                  Clear
                </Button>
              ) : null
            }
          />
          <CardBody>
            <CategoryChart
              data={categoryData}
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
              selectedMonth ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => selectMonth(null)}
                >
                  Clear
                </Button>
              ) : null
            }
          />
          <CardBody>
            <MonthlyTrendChart
              data={monthData}
              selectedMonth={selectedMonth}
              onSelectMonth={selectMonth}
            />
          </CardBody>
        </Card>
      </section>

      {/* --- Transactions --- */}
      <section
        aria-labelledby="transactions-heading"
        className={styles.table}
        data-pending={isFiltering || undefined}
      >
        <h2 id="transactions-heading" className={styles.sectionTitle}>
          Transactions
        </h2>

        <FilterBar
          filters={filters}
          onChange={updateFilters}
          categories={categories}
          resultCount={filtered.length}
        />

        <TransactionTable
          transactions={pageRows}
          sort={sort}
          onSortChange={changeSort}
          onSelect={setSelected}
          selectedId={selected?.id ?? null}
        />

        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </section>

      <Modal
        isOpen={selected !== null}
        onClose={() => setSelected(null)}
        title="Transaction detail"
        size="md"
      >
        {/* Guarded rather than rendered unconditionally: `selected` is null
            while the modal is closed. */}
        {selected ? <TransactionDetail transaction={selected} /> : null}
      </Modal>
    </div>
  );
}
