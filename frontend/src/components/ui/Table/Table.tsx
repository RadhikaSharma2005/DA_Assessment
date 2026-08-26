"use client";

import { clsx } from "clsx";
import type { ReactNode } from "react";

import { SortIcon } from "./SortIcon";
import styles from "./Table.module.css";
import type { Column, SortState } from "./types";

export interface TableProps<T> {
  columns: Column<T>[];
  rows: T[];

  /**
   * Stable identity for each row. Using an array index here would make
   * React reuse DOM nodes across pages, so row 1 of page 2 would inherit
   * row 1 of page 1's state.
   */
  getRowId: (row: T) => string;

  /**
   * Describes the table for screen readers. Visually hidden by default —
   * a sighted user already has the surrounding card heading.
   */
  caption: string;

  sort?: SortState;
  onSortChange?: (next: SortState) => void;

  /** Makes rows interactive. Omit to render a plain, static table. */
  onRowClick?: (row: T) => void;

  /** Highlights the row currently open in a drawer or modal. */
  activeRowId?: string | null;

  isLoading?: boolean;
  /** Rows of shimmer to show while loading. Match your page size. */
  skeletonRows?: number;

  /** Any truthy value switches the table into its error state. */
  error?: unknown;
  onRetry?: () => void;

  emptyState?: ReactNode;

  /** Header stays put while the body scrolls. */
  stickyHeader?: boolean;

  /**
   * Caps the scroll area. Required for a sticky header to have anything
   * to stick to — without a bounded height the page scrolls instead of
   * the table body.
   */
  maxHeight?: string;

  className?: string;
}

/**
 * A generic, dependency-free data table.
 *
 * It knows nothing about transactions, currency or coins. It renders rows
 * of `T` according to a column configuration, and reports interaction
 * (sort, row click) upward. All data operations — filtering, sorting,
 * pagination — happen on the server; this component is purely a view.
 */
export function Table<T>({
  columns,
  rows,
  getRowId,
  caption,
  sort,
  onSortChange,
  onRowClick,
  activeRowId,
  isLoading = false,
  skeletonRows = 10,
  error,
  onRetry,
  emptyState,
  stickyHeader = true,
  maxHeight,
  className,
}: TableProps<T>) {
  const isInteractive = Boolean(onRowClick);

  // Precedence matters: an error must win over stale rows, and the empty
  // state must not flash while the first page is still loading.
  const showError = Boolean(error);
  const showSkeleton = !showError && isLoading && rows.length === 0;
  const showEmpty = !showError && !isLoading && rows.length === 0;

  function handleSort(column: Column<T>) {
    if (!column.sortable || !onSortChange) return;

    const isActive = sort?.columnId === column.id;
    onSortChange({
      columnId: column.id,
      // Re-clicking the active column flips direction. A newly chosen
      // column starts descending, which for dates and amounts means
      // "largest / most recent first" — almost always what is wanted.
      direction: isActive && sort?.direction === "desc" ? "asc" : "desc",
    });
  }

  return (
    <div className={clsx(styles.root, className)}>
      <div
        className={clsx(styles.scroll, stickyHeader && styles.hasStickyHeader)}
        style={maxHeight ? { maxHeight } : undefined}
        // Keyboard users must be able to scroll the region, which requires
        // it to be focusable and labelled.
        tabIndex={0}
        role="region"
        aria-label={caption}
        aria-busy={isLoading || undefined}
      >
        <table className={styles.table}>
          <caption className="srOnly">{caption}</caption>

          <thead className={styles.thead}>
            <tr>
              {columns.map((column) => {
                const isSorted = sort?.columnId === column.id;

                return (
                  <th
                    key={column.id}
                    scope="col"
                    style={column.width ? { width: column.width } : undefined}
                    className={clsx(
                      styles.th,
                      column.align && styles[`align-${column.align}`],
                      column.hideBelow && styles[`hide-${column.hideBelow}`],
                      isSorted && styles.thSorted,
                    )}
                    // aria-sort is how a screen reader announces the current
                    // sort. It belongs on the th, not on the button inside.
                    aria-sort={
                      isSorted
                        ? sort?.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : column.sortable
                          ? "none"
                          : undefined
                    }
                  >
                    {column.sortable ? (
                      <button
                        type="button"
                        className={styles.sortButton}
                        onClick={() => handleSort(column)}
                      >
                        <span>{column.header}</span>
                        <SortIcon
                          direction={isSorted ? sort?.direction : undefined}
                        />
                      </button>
                    ) : (
                      <span className={styles.thLabel}>
                        {column.header}
                        {column.srLabel ? (
                          <span className="srOnly">{column.srLabel}</span>
                        ) : null}
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className={styles.tbody}>
            {showSkeleton
              ? Array.from({ length: skeletonRows }, (_, rowIndex) => (
                  <tr key={`skeleton-${rowIndex}`} className={styles.skeletonRow}>
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        className={clsx(
                          styles.td,
                          column.hideBelow && styles[`hide-${column.hideBelow}`],
                        )}
                      >
                        {/* aria-hidden: the region's aria-busy already
                            announces loading. */}
                        <span className={styles.skeletonBar} aria-hidden="true" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => {
                  const id = getRowId(row);
                  const isActive = activeRowId === id;

                  return (
                    <tr
                      key={id}
                      className={clsx(
                        styles.tr,
                        isInteractive && styles.trInteractive,
                        isActive && styles.trActive,
                      )}
                      // A clickable row must also be reachable and operable
                      // by keyboard, so it takes focus and responds to
                      // Enter and Space the way a button does.
                      tabIndex={isInteractive ? 0 : undefined}
                      role={isInteractive ? "button" : undefined}
                      aria-current={isActive || undefined}
                      onClick={isInteractive ? () => onRowClick?.(row) : undefined}
                      onKeyDown={
                        isInteractive
                          ? (event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                // Space scrolls the page by default.
                                event.preventDefault();
                                onRowClick?.(row);
                              }
                            }
                          : undefined
                      }
                    >
                      {columns.map((column) => (
                        <td
                          key={column.id}
                          className={clsx(
                            styles.td,
                            column.align && styles[`align-${column.align}`],
                            column.isNumeric && styles.numeric,
                            column.hideBelow && styles[`hide-${column.hideBelow}`],
                          )}
                        >
                          {column.cell(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
          </tbody>
        </table>

        {/* Error and empty states render outside the table rather than as a
            full-width cell. A colSpan cell inherits table layout and fights
            the column widths; a sibling block can simply be centred. */}
        {showError ? (
          <TableStatus
            title="Could not load this data"
            description={
              error instanceof Error
                ? error.message
                : "Something went wrong while fetching. Please try again."
            }
            action={
              onRetry ? (
                <button type="button" className={styles.retry} onClick={onRetry}>
                  Try again
                </button>
              ) : null
            }
            tone="error"
          />
        ) : null}

        {showEmpty ? (
          emptyState ?? (
            <TableStatus
              title="Nothing to show"
              description="No rows match the current filters."
            />
          )
        ) : null}
      </div>
    </div>
  );
}

function TableStatus({
  title,
  description,
  action,
  tone = "neutral",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  tone?: "neutral" | "error";
}) {
  return (
    <div
      className={clsx(styles.status, tone === "error" && styles.statusError)}
      // Errors interrupt; an empty result is just information.
      role={tone === "error" ? "alert" : "status"}
    >
      <p className={styles.statusTitle}>{title}</p>
      {description ? <p className={styles.statusText}>{description}</p> : null}
      {action ? <div className={styles.statusAction}>{action}</div> : null}
    </div>
  );
}
