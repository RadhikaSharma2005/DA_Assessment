"use client";

import { memo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatRupees } from "@/lib/format";
import styles from "./MonthlyTrendChart.module.css";

/** One bar. `total` is a number for plotting; see CategoryDatum. */
export interface MonthDatum {
  /** YYYY-MM. Sort key and stable React key. */
  month: string;
  /** "Apr 25" — for the axis. */
  label: string;
  total: number;
  count: number;
}

export interface MonthlyTrendChartProps {
  data: MonthDatum[];
  /** `expanded` gives the bars more height in the focused view. */
  variant?: "compact" | "expanded";
  /** YYYY-MM of the filtered month, or null. */
  selectedMonth: string | null;
  onSelectMonth: (month: string | null) => void;
  isLoading?: boolean;
}

/**
 * Monthly spend.
 *
 * Bars rather than a line: each month is a discrete total that can be
 * compared against its neighbours, not a continuous quantity sampled over
 * time. Bars also give a click target big enough to drive the filter.
 *
 * One y-axis only. A second scale for transaction count would make the
 * two series visually comparable when they are not.
 */
function MonthlyTrendChartImpl({
  data,
  variant = "compact",
  selectedMonth,
  onSelectMonth,
  isLoading = false,
}: MonthlyTrendChartProps) {
  const isEmpty = !isLoading && data.length === 0;

  return (
    // The container renders unconditionally — never swapped out for a
    // loading or empty element.
    //
    // Recharts' ResponsiveContainer measures its parent once, through a
    // ResizeObserver, when it mounts. Mounting it only after data arrives
    // means it can miss the layout pass entirely and latch onto 0x0, which
    // renders a silently blank chart. Mounting once and overlaying the
    // other states keeps its box stable for its whole life.
    <div
      className={styles.root}
      data-variant={variant === "expanded" ? "expanded" : undefined}
    >
      {isLoading ? (
        <div className={styles.overlay} aria-hidden="true">
          <div className={styles.placeholderBar} />
        </div>
      ) : null}

      {isEmpty ? (
        <p className={styles.overlayText} role="status">
          No settled spending to chart yet.
        </p>
      ) : null}

      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 4, bottom: 0, left: 4 }}
          barCategoryGap="22%"
        >
          {/* Horizontal rules only. Vertical ones add ink without helping
              read a bar's height. */}
          <CartesianGrid
            vertical={false}
            stroke="var(--chart-grid)"
            strokeDasharray="0"
          />

          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: "var(--chart-grid)" }}
            tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
            dy={4}
          />

          <YAxis
            tickLine={false}
            axisLine={false}
            width={52}
            tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
            // Thousands, so the axis stays legible at four or five digits.
            tickFormatter={(value: number) =>
              value === 0 ? "0" : `${Math.round(value / 1000)}k`
            }
          />

          <Tooltip
            cursor={{ fill: "var(--bg-surface-hover)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const datum = payload[0].payload as MonthDatum;

              return (
                <div className={styles.tooltip}>
                  <p className={styles.tooltipMonth}>{datum.label}</p>
                  <p className={styles.tooltipValue}>
                    {formatRupees(datum.total)}
                  </p>
                  <p className={styles.tooltipMeta}>
                    {datum.count} settled{" "}
                    {datum.count === 1 ? "payment" : "payments"}
                  </p>
                </div>
              );
            }}
          />

          <Bar
            dataKey="total"
            // Rounded top corners only — the base stays anchored to the
            // baseline so bar heights remain honestly comparable.
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
            onClick={(entry: unknown) => {
              const datum = entry as MonthDatum;
              onSelectMonth(
                selectedMonth === datum.month ? null : datum.month,
              );
            }}
            className={styles.bar}
          >
            {data.map((datum) => (
              <Cell
                key={datum.month}
                fill="var(--chart-1)"
                // Dimming the others is what makes the selection read as a
                // filter rather than a highlight.
                opacity={
                  selectedMonth === null || selectedMonth === datum.month
                    ? 1
                    : 0.25
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Memoised for the same reason as CategoryChart — see the note there. */
export const MonthlyTrendChart = memo(MonthlyTrendChartImpl);
