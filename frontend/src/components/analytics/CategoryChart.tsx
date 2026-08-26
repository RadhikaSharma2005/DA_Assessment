"use client";

import { clsx } from "clsx";
import { memo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

import { formatRupees, formatRupeesShort } from "@/lib/format";
import styles from "./CategoryChart.module.css";

/**
 * A slice, ready to plot.
 *
 * `total` is a number here, not the API's string. The conversion happens
 * once in DashboardView at the point of plotting — the sum itself was
 * computed exactly in Postgres, so this is a display cast, not arithmetic
 * on money.
 */
export interface CategoryDatum {
  category: string;
  total: number;
  count: number;
  /** Fraction of the grand total, 0 to 1. */
  share: number;
  /** CSS variable for this slice's colour. */
  color: string;
}

export interface CategoryChartProps {
  data: CategoryDatum[];
  /**
   * `compact` fits the dashboard card. `expanded` is the focused view: a
   * larger donut and a legend carrying transaction counts as well as
   * totals, which there is no room for at card size.
   */
  variant?: "compact" | "expanded";
  /** Currently filtered category, highlighted and toggled off on re-click. */
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  isLoading?: boolean;
}

/**
 * Spend by category, as a donut with a value legend.
 *
 * Three things follow from the data-viz rules:
 *
 *  - Colour comes from the caller, keyed to category identity, so
 *    filtering does not repaint the surviving slices.
 *  - The legend carries the rupee value beside every swatch. Three of the
 *    eight light-mode hues sit below 3:1 against the surface, and the
 *    relief rule requires visible labels rather than colour alone.
 *  - A 2px gap between segments separates adjacent hues, which is what
 *    lets the palette clear its colour-vision-deficiency threshold.
 */
function CategoryChartImpl({
  data,
  variant = "compact",
  selectedCategory,
  onSelectCategory,
  isLoading = false,
}: CategoryChartProps) {
  const isExpanded = variant === "expanded";
  const total = data.reduce((sum, d) => sum + d.total, 0);

  if (isLoading) {
    return <div className={styles.placeholder} aria-hidden="true" />;
  }

  if (data.length === 0) {
    return (
      <p className={styles.empty} role="status">
        No settled spending to chart yet.
      </p>
    );
  }

  return (
    <div className={clsx(styles.root, isExpanded && styles.expanded)}>
      <div className={styles.chartWrap}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="total"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius="62%"
              outerRadius="100%"
              // The gap between segments, in degrees.
              paddingAngle={2}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
              stroke="none"
            >
              {data.map((entry) => {
                const isDimmed =
                  selectedCategory !== null &&
                  selectedCategory !== entry.category;

                return (
                  <Cell
                    key={entry.category}
                    // A CSS variable as an SVG fill, so the slice re-colours
                    // on theme change with no JavaScript.
                    fill={entry.color}
                    opacity={isDimmed ? 0.25 : 1}
                    className={styles.slice}
                    onClick={() =>
                      onSelectCategory(
                        selectedCategory === entry.category
                          ? null
                          : entry.category,
                      )
                    }
                  />
                );
              })}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        {/* The hole in the donut is the natural place for the total, and
            it saves a separate label. */}
        <div className={styles.centre} aria-hidden="true">
          <span className={styles.centreLabel}>
            {selectedCategory ?? "Total"}
          </span>
          {/* Compact notation here specifically. The hole is 62% of the
              donut's width — about 129px at card size — and a full figure
              like ₹6,19,01,381 is 140px, so it spills across the ring.
              The legend beside it carries every exact value. */}
          <span className={styles.centreValue}>
            {formatRupeesShort(
              selectedCategory
                ? (data.find((d) => d.category === selectedCategory)?.total ?? 0)
                : total,
            )}
          </span>
        </div>
      </div>

      {/* A real button list rather than Recharts' legend: it is keyboard
          operable, announces its pressed state, and doubles as the filter
          control. */}
      <ul className={styles.legend}>
        {data.map((entry) => {
          const isSelected = selectedCategory === entry.category;

          return (
            <li key={entry.category}>
              <button
                type="button"
                aria-pressed={isSelected}
                className={clsx(styles.legendItem, isSelected && styles.on)}
                onClick={() =>
                  onSelectCategory(isSelected ? null : entry.category)
                }
              >
                <span
                  className={styles.swatch}
                  style={{ backgroundColor: entry.color }}
                  aria-hidden="true"
                />
                <span className={styles.legendName}>{entry.category}</span>
                <span className={styles.legendValue}>
                  {formatRupees(entry.total)}
                </span>
                {isExpanded ? (
                  <span className={styles.legendCount}>
                    {entry.count} txns
                  </span>
                ) : null}
                <span className={styles.legendShare}>
                  {Math.round(entry.share * 100)}%
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Memoised because rendering an SVG donut is expensive and this component's
 * props only change when the filtered data does. Without it, paging the
 * table or opening the detail modal — neither of which touches the chart —
 * would re-render the whole thing.
 */
export const CategoryChart = memo(CategoryChartImpl);
