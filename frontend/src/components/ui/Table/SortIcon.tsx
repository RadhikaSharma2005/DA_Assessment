import { clsx } from "clsx";

import styles from "./Table.module.css";
import type { SortDirection } from "./types";

/**
 * Two stacked chevrons. Both sit dimmed when the column is unsorted, which
 * advertises that the column *can* be sorted; the active direction lights
 * up. An icon that only appears once sorted gives the user no hint that
 * sorting is available at all.
 *
 * Decorative — the header's `aria-sort` carries the meaning for assistive
 * technology.
 */
export function SortIcon({ direction }: { direction?: SortDirection }) {
  return (
    <svg
      className={styles.sortIcon}
      viewBox="0 0 12 12"
      width="12"
      height="12"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M6 1.5 9 5H3z"
        className={clsx(styles.chevron, direction === "asc" && styles.chevronOn)}
      />
      <path
        d="M6 10.5 3 7h6z"
        className={clsx(styles.chevron, direction === "desc" && styles.chevronOn)}
      />
    </svg>
  );
}
