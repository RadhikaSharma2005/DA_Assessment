"use client";

import { useMemo, useState } from "react";

import { Badge, Button, Table } from "@/components/ui";
import type { Column, SortState } from "@/components/ui";
import styles from "./TableDemo.module.css";

/**
 * Demonstrates the Table in each of its states.
 *
 * This file carries "use client" because it holds state and handles
 * clicks. The page that imports it stays a server component — only this
 * subtree becomes client code. Marking the boundary as low in the tree as
 * possible is what keeps the JavaScript bundle small.
 *
 * The shape below is a placeholder standing in for the real dataset. When
 * transactions.json lands, only this type and the column config change;
 * the Table itself does not.
 */
interface DemoRow {
  id: string;
  merchant: string;
  category: string;
  date: string;
  amount: number;
  status: "success" | "pending" | "failed";
  coins: number;
}

const DEMO_ROWS: DemoRow[] = [
  { id: "t1", merchant: "Blue Tokai Coffee", category: "Food & Drink", date: "2026-08-24", amount: 480, status: "success", coins: 4 },
  { id: "t2", merchant: "Indian Oil", category: "Fuel", date: "2026-08-23", amount: 3250, status: "success", coins: 32 },
  { id: "t3", merchant: "Amazon", category: "Shopping", date: "2026-08-22", amount: 12499, status: "pending", coins: 0 },
  { id: "t4", merchant: "BESCOM Electricity", category: "Utilities", date: "2026-08-21", amount: 2140, status: "failed", coins: 0 },
  { id: "t5", merchant: "Swiggy", category: "Food & Drink", date: "2026-08-20", amount: 745, status: "success", coins: 7 },
  { id: "t6", merchant: "Apollo Pharmacy", category: "Health", date: "2026-08-19", amount: 1180, status: "success", coins: 11 },
  { id: "t7", merchant: "Uber", category: "Transport", date: "2026-08-18", amount: 312, status: "success", coins: 3 },
  { id: "t8", merchant: "Croma Electronics", category: "Shopping", date: "2026-08-17", amount: 8990, status: "success", coins: 50 },
];

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const shortDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
});

const STATUS_TONE = {
  success: "success",
  pending: "pending",
  failed: "failed",
} as const;

export function TableDemo() {
  const [sort, setSort] = useState<SortState>({
    columnId: "date",
    direction: "desc",
  });
  const [activeRowId, setActiveRowId] = useState<string | null>(null);

  /**
   * Sorted here only because this demo has no backend. In the real
   * dashboard the sort state goes into the API request and Postgres does
   * the ordering across all 10,000 rows — sorting the current page in the
   * browser would only ever reorder the 50 rows already on screen.
   */
  const rows = useMemo(() => {
    const copy = [...DEMO_ROWS];
    copy.sort((a, b) => {
      const dir = sort.direction === "asc" ? 1 : -1;
      if (sort.columnId === "amount") return (a.amount - b.amount) * dir;
      if (sort.columnId === "date") return a.date.localeCompare(b.date) * dir;
      return 0;
    });
    return copy;
  }, [sort]);

  const columns = useMemo<Column<DemoRow>[]>(
    () => [
      {
        id: "merchant",
        header: "Merchant",
        cell: (row) => (
          <div className={styles.merchant}>
            <span className={styles.merchantName}>{row.merchant}</span>
            <span className={styles.merchantMeta}>{row.category}</span>
          </div>
        ),
      },
      {
        id: "category",
        header: "Category",
        hideBelow: "md",
        cell: (row) => <Badge tone="neutral" size="sm">{row.category}</Badge>,
      },
      {
        id: "date",
        header: "Date",
        sortable: true,
        hideBelow: "sm",
        cell: (row) => shortDate.format(new Date(row.date)),
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => (
          <Badge tone={STATUS_TONE[row.status]} size="sm" withDot>
            {row.status}
          </Badge>
        ),
      },
      {
        id: "coins",
        header: "Coins",
        align: "right",
        isNumeric: true,
        hideBelow: "md",
        cell: (row) =>
          row.coins > 0 ? (
            <span className={styles.coins}>+{row.coins}</span>
          ) : (
            <span className={styles.zero}>—</span>
          ),
      },
      {
        id: "amount",
        header: "Amount",
        align: "right",
        isNumeric: true,
        sortable: true,
        width: "9rem",
        cell: (row) => rupees.format(row.amount),
      },
    ],
    [],
  );

  return (
    <div className={styles.stack}>
      <div className={styles.controls}>
        <p className={styles.hint}>
          Click a row, sort by Date or Amount, then narrow the window — Category
          and Coins drop out first, Date next.
        </p>
        {activeRowId ? (
          <Button size="sm" variant="ghost" onClick={() => setActiveRowId(null)}>
            Clear selection
          </Button>
        ) : null}
      </div>

      <Table
        caption="Demo transactions"
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        sort={sort}
        onSortChange={setSort}
        onRowClick={(row) => setActiveRowId(row.id)}
        activeRowId={activeRowId}
        maxHeight="20rem"
      />

      <div className={styles.stateGrid}>
        <div className={styles.state}>
          <p className={styles.stateLabel}>Loading</p>
          <Table
            caption="Loading example"
            columns={columns}
            rows={[]}
            getRowId={(row: DemoRow) => row.id}
            isLoading
            skeletonRows={4}
          />
        </div>

        <div className={styles.state}>
          <p className={styles.stateLabel}>Empty</p>
          <Table
            caption="Empty example"
            columns={columns}
            rows={[]}
            getRowId={(row: DemoRow) => row.id}
          />
        </div>

        <div className={styles.state}>
          <p className={styles.stateLabel}>Error</p>
          <Table
            caption="Error example"
            columns={columns}
            rows={[]}
            getRowId={(row: DemoRow) => row.id}
            error={new Error("The server did not respond in time.")}
            onRetry={() => undefined}
          />
        </div>
      </div>
    </div>
  );
}
