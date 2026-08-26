import type { Transaction } from "@/types/transaction";

/**
 * Chart aggregation.
 *
 * TEMPORARY, like `stats.ts` — these totals move to
 * /api/v1/analytics/* so they are computed in Postgres over the whole
 * dataset with exact NUMERIC arithmetic, rather than over the page the
 * browser happens to hold using floats.
 */

/** Categorical slots, in fixed order. Assigned by identity, never cycled. */
export const CHART_SLOTS = 8;

export interface CategoryDatum {
  category: string;
  total: number;
  count: number;
  /** Share of the total, 0–1. */
  share: number;
  /** CSS variable for this slice's colour. */
  color: string;
}

export interface MonthDatum {
  /** YYYY-MM, used as the sort key and React key. */
  month: string;
  /** "Apr 25" — for the axis. */
  label: string;
  total: number;
  count: number;
}

/**
 * Spend per category, largest first.
 *
 * Only settled payments count: a failed payment was never charged, and a
 * pending one has not been. Including them would inflate every slice.
 *
 * Colour is assigned here, by rank within this result. That is a
 * deliberate exception to "colour follows the entity": the category set is
 * data-driven and unknown at build time, so slots are handed out on first
 * render and then held steady by `colorByCategory` below.
 */
export function spendByCategory(transactions: Transaction[]): CategoryDatum[] {
  const totals = new Map<string, { total: number; count: number }>();

  for (const transaction of transactions) {
    if (transaction.status !== "SUCCESS") continue;

    const existing = totals.get(transaction.category);
    if (existing) {
      existing.total += transaction.amount;
      existing.count += 1;
    } else {
      totals.set(transaction.category, {
        total: transaction.amount,
        count: 1,
      });
    }
  }

  const grandTotal = [...totals.values()].reduce((sum, t) => sum + t.total, 0);

  const sorted = [...totals.entries()]
    .map(([category, t]) => ({
      category,
      total: t.total,
      count: t.count,
      share: grandTotal > 0 ? t.total / grandTotal : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // Past eight categories, fold the tail into "Other" rather than
  // generating a ninth hue.
  if (sorted.length > CHART_SLOTS) {
    const head = sorted.slice(0, CHART_SLOTS - 1);
    const tail = sorted.slice(CHART_SLOTS - 1);

    head.push({
      category: "Other",
      total: tail.reduce((sum, t) => sum + t.total, 0),
      count: tail.reduce((sum, t) => sum + t.count, 0),
      share: tail.reduce((sum, t) => sum + t.share, 0),
    });

    return head.map((datum, index) => ({
      ...datum,
      color:
        datum.category === "Other"
          ? "var(--chart-other)"
          : `var(--chart-${index + 1})`,
    }));
  }

  return sorted.map((datum, index) => ({
    ...datum,
    color: `var(--chart-${index + 1})`,
  }));
}

/**
 * A stable category → colour map.
 *
 * Built once from the unfiltered dataset and passed down, so filtering the
 * table does not repaint the surviving slices. Without this, removing the
 * largest category would shift every remaining one up a slot and every
 * colour would change — which reads as the data changing rather than the
 * selection changing.
 */
export function colorByCategory(
  transactions: Transaction[],
): Map<string, string> {
  const ranked = spendByCategory(transactions);
  return new Map(ranked.map((datum) => [datum.category, datum.color]));
}

/**
 * Spend per calendar month, oldest first.
 *
 * Months with no transactions are filled in with zero, so a gap in
 * spending renders as a dip rather than the line skipping over it and
 * implying continuity that is not there.
 */
export function spendByMonth(transactions: Transaction[]): MonthDatum[] {
  const totals = new Map<string, { total: number; count: number }>();

  for (const transaction of transactions) {
    if (transaction.status !== "SUCCESS") continue;

    const month = transaction.timestamp.slice(0, 7); // YYYY-MM
    const existing = totals.get(month);
    if (existing) {
      existing.total += transaction.amount;
      existing.count += 1;
    } else {
      totals.set(month, { total: transaction.amount, count: 1 });
    }
  }

  if (totals.size === 0) return [];

  const months = [...totals.keys()].sort();
  const filled: MonthDatum[] = [];

  const [startYear, startMonth] = months[0].split("-").map(Number);
  const [endYear, endMonth] = months[months.length - 1].split("-").map(Number);

  let year = startYear;
  let month = startMonth;

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const key = `${year}-${String(month).padStart(2, "0")}`;
    const entry = totals.get(key);

    filled.push({
      month: key,
      // Date.UTC avoids the local-timezone shift that `new Date(y, m)`
      // would introduce.
      label: new Intl.DateTimeFormat("en-IN", {
        month: "short",
        year: "2-digit",
      }).format(new Date(Date.UTC(year, month - 1, 1))),
      total: entry?.total ?? 0,
      count: entry?.count ?? 0,
    });

    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return filled;
}
