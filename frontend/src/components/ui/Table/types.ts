import type { ReactNode } from "react";

/**
 * Describes one column.
 *
 * Columns are configuration rather than markup. The table maps over this
 * array twice — once to build the header row, once per row to build the
 * cells — which keeps headers and cells structurally impossible to get out
 * of sync.
 *
 * `T` is the row type, so `cell` receives a fully typed row and TypeScript
 * catches a mistyped field name at compile time.
 */
export interface Column<T> {
  /** Stable key. Also the value reported when this column is sorted. */
  id: string;

  header: ReactNode;

  /** Builds the cell content for one row. */
  cell: (row: T) => ReactNode;

  /**
   * Adds a sort button to the header. The table does not sort anything
   * itself — it reports intent via `onSortChange` and renders whatever
   * rows it is given. Sorting 10,000 transactions belongs in Postgres,
   * not in the browser.
   */
  sortable?: boolean;

  align?: "left" | "center" | "right";

  /**
   * Renders the cell with tabular figures, so digits occupy equal width
   * and amounts line up vertically down the column.
   */
  isNumeric?: boolean;

  /** Any valid CSS width, e.g. "8rem" or "20%". */
  width?: string;

  /**
   * Drops the column below this viewport width. Used to keep the table
   * readable at 360px without horizontal scrolling.
   */
  hideBelow?: "sm" | "md" | "lg";

  /** Screen-reader label when `header` is an icon or is left empty. */
  srLabel?: string;
}

export type SortDirection = "asc" | "desc";

export interface SortState {
  /** Matches a `Column.id`. */
  columnId: string;
  direction: SortDirection;
}
