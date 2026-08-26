"use client";

import { memo, useMemo } from "react";

import { Avatar, Badge, Table } from "@/components/ui";
import type { BadgeTone, Column, SortState } from "@/components/ui";
import { formatDateShort, formatRupees } from "@/lib/format";
import type { Transaction, TransactionStatus } from "@/types/transaction";
import styles from "./TransactionTable.module.css";

/**
 * Maps the API's uppercase status onto a Badge tone.
 *
 * Typed as a Record over TransactionStatus rather than a loose object, so
 * adding a status to the union (REFUNDED, say) becomes a compile error
 * here until a tone is chosen for it. The alternative — an untyped lookup
 * — would silently render an unstyled badge.
 */
const STATUS_TONE: Record<TransactionStatus, BadgeTone> = {
  SUCCESS: "success",
  PENDING: "pending",
  FAILED: "failed",
};

const STATUS_LABEL: Record<TransactionStatus, string> = {
  SUCCESS: "Success",
  PENDING: "Pending",
  FAILED: "Failed",
};

export interface TransactionTableProps {
  /** Already filtered, sorted and paginated by the caller. */
  transactions: Transaction[];
  /**
   * Sort is controlled by the parent, not owned here. Ordering has to
   * happen across the whole result set before pagination; a table that
   * sorted its own rows could only ever reorder the current page.
   */
  sort: SortState;
  onSortChange: (sort: SortState) => void;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Opens the detail view. Wired to a drawer or modal by the page. */
  onSelect?: (transaction: Transaction) => void;
  selectedId?: string | null;
}

/**
 * The transaction-specific layer over the generic `ui/Table`.
 *
 * Everything the table knows about money, coins and payment status lives
 * here in the column configuration. `ui/Table` itself stays domain-free
 * and is reusable for redemption history later.
 */
function TransactionTableImpl({
  transactions,
  sort,
  onSortChange,
  isLoading = false,
  error,
  onRetry,
  onSelect,
  selectedId,
}: TransactionTableProps) {
  /**
   * The largest amount on this page, which the magnitude bars are drawn
   * against.
   *
   * Scoped to the page rather than the dataset on purpose: against the
   * global maximum of Rs 7,42,350 almost every bar would be a sliver, and
   * the column would carry no information. Per page, the bars compare the
   * rows actually being read.
   */
  const pageMax = useMemo(
    () =>
      transactions.reduce(
        (max, row) => Math.max(max, Number(row.amount)),
        0,
      ),
    [transactions],
  );

  const columns = useMemo<Column<Transaction>[]>(
    () => [
      {
        id: "merchant",
        header: "Merchant",
        // Under fixed layout, columns without a width split the remainder
        // evenly. Merchant carries the longest text, so it is given the
        // largest share explicitly.
        width: "34%",
        cell: (row) => (
          <div className={styles.merchantCell}>
            <Avatar name={row.merchant} size="sm" />
            <div className={styles.merchant}>
              <span className={styles.merchantName}>{row.merchant}</span>
              {/* Shown only once the Category column drops out on narrow
                  screens, so the information survives without duplicating. */}
              <span className={styles.merchantMeta}>{row.category}</span>
            </div>
          </div>
        ),
      },
      {
        id: "category",
        header: "Category",
        hideBelow: "md",
        cell: (row) => (
          <Badge tone="neutral" size="sm">
            {row.category}
          </Badge>
        ),
      },
      {
        id: "occurredAt",
        header: "Date",
        sortable: true,
        hideBelow: "sm",
        width: "7rem",
        cell: (row) => formatDateShort(row.occurredAt),
      },
      {
        id: "status",
        header: "Status",
        // No fixed width: the badge sizes itself, and a hard 8rem here
        // pushed the table past the viewport at 360px.
        cell: (row) => (
          <Badge tone={STATUS_TONE[row.status]} size="sm" withDot>
            {STATUS_LABEL[row.status]}
          </Badge>
        ),
      },
      {
        id: "coins",
        header: "Coins",
        align: "right",
        isNumeric: true,
        hideBelow: "md",
        width: "6rem",
        cell: (row) => {
          // Computed by the database, not recomputed here — the server is
          // the authority on what a transaction earned.
          const coins = row.coinsEarned;
          return coins > 0 ? (
            <span className={styles.coins}>
              <span className={styles.coinDot} aria-hidden="true" />
              {coins}
            </span>
          ) : (
            // An em dash reads as "nothing here" far better than a 0,
            // which looks like a real earned value.
            <span className={styles.noCoins} aria-label="No coins earned">
              —
            </span>
          );
        },
      },
      {
        id: "amount",
        header: "Amount",
        align: "right",
        isNumeric: true,
        sortable: true,
        width: "7.5rem",
        cell: (row) => {
          const share = pageMax > 0 ? Number(row.amount) / pageMax : 0;
          // A floor of 4%, because a true share can be as low as 0.005 —
          // a third of a pixel, which reads as missing data rather than
          // as a small value. Both are visually "tiny" at this size, and
          // showing nothing is the more misleading of the two.
          const barScale = share > 0 ? Math.max(share, 0.04) : 0;

          return (
            <span className={styles.amountCell}>
              <span
                className={
                  row.status === "FAILED" ? styles.amountFailed : styles.amount
                }
              >
                {formatRupees(row.amount)}
              </span>
              {/* Relative magnitude, drawn under the figure. Decorative —
                  the number above it is the actual value — so it is
                  hidden from assistive technology. */}
              <span
                className={styles.amountBar}
                aria-hidden="true"
                style={{ transform: `scaleX(${barScale})` }}
              />
            </span>
          );
        },
      },
    ],
    [pageMax],
  );

  return (
    <Table
      caption="Transactions"
      columns={columns}
      rows={transactions}
      getRowId={(row) => row.id}
      sort={sort}
      onSortChange={onSortChange}
      onRowClick={onSelect}
      activeRowId={selectedId}
      isLoading={isLoading}
      error={error}
      onRetry={onRetry}
      skeletonRows={10}
      maxHeight="32rem"
    />
  );
}

/**
 * Memoised so that opening the detail modal, or a chart re-rendering, does
 * not rebuild 25 rows of cells for no reason.
 */
export const TransactionTable = memo(TransactionTableImpl);
