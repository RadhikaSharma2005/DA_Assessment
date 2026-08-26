"use client";

import { clsx } from "clsx";

import styles from "./Pagination.module.css";

export interface PaginationProps {
  /** 1-based. */
  page: number;
  pageSize: number;
  /** Total rows across every page, not the length of the current page. */
  totalItems: number;
  onPageChange: (page: number) => void;
  className?: string;
}

/**
 * Builds the page list with ellipses: 1 … 4 5 6 … 20
 *
 * Always shows the first and last page, plus one either side of the
 * current one. Returning a fixed-length window keeps the control from
 * changing width as the user pages through, which would make the buttons
 * move under the cursor.
 */
function buildPages(page: number, pageCount: number): (number | "gap")[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }

  const pages: (number | "gap")[] = [1];

  const start = Math.max(2, page - 1);
  const end = Math.min(pageCount - 1, page + 1);

  if (start > 2) pages.push("gap");
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (end < pageCount - 1) pages.push("gap");

  pages.push(pageCount);
  return pages;
}

export function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  className,
}: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize));

  // Nothing to paginate.
  if (totalItems === 0) return null;

  const firstRow = (page - 1) * pageSize + 1;
  const lastRow = Math.min(page * pageSize, totalItems);
  const pages = buildPages(page, pageCount);

  return (
    <nav className={clsx(styles.root, className)} aria-label="Pagination">
      <p className={styles.summary}>
        <span className={styles.summaryStrong}>
          {firstRow.toLocaleString("en-IN")}–{lastRow.toLocaleString("en-IN")}
        </span>{" "}
        of {totalItems.toLocaleString("en-IN")}
      </p>

      <div className={styles.controls}>
        <button
          type="button"
          className={styles.arrow}
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path
              d="M7.5 2.5 4 6l3.5 3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <ul className={styles.pageList}>
          {pages.map((entry, index) =>
            entry === "gap" ? (
              // Index is a safe key here: the list is rebuilt wholesale on
              // every page change and never reordered in place.
              <li key={`gap-${index}`} className={styles.gap} aria-hidden="true">
                …
              </li>
            ) : (
              <li key={entry}>
                <button
                  type="button"
                  className={clsx(
                    styles.page,
                    entry === page && styles.pageActive,
                  )}
                  onClick={() => onPageChange(entry)}
                  // Tells a screen reader which page is the current one.
                  aria-current={entry === page ? "page" : undefined}
                  aria-label={`Page ${entry}`}
                >
                  {entry}
                </button>
              </li>
            ),
          )}
        </ul>

        <button
          type="button"
          className={styles.arrow}
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount}
          aria-label="Next page"
        >
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path
              d="M4.5 2.5 8 6l-3.5 3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </nav>
  );
}
