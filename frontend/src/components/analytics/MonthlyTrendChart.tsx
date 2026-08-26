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

import type { MonthDatum } from "@/lib/analytics";
import { formatRupees } from "@/lib/format";
import styles from "./MonthlyTrendChart.module.css";

export interface MonthlyTrendChartProps {
  data: MonthDatum[];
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
  selectedMonth,
  onSelectMonth,
  isLoading = false,
}: MonthlyTrendChartProps) {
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
    <div className={styles.root}>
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
