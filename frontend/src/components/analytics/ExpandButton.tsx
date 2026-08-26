"use client";

import styles from "./ExpandButton.module.css";

export interface ExpandButtonProps {
  /** Named in the accessible label, e.g. "Spend by category". */
  chartName: string;
  onClick: () => void;
}

/**
 * Opens a chart in the focused view.
 *
 * A real button rather than a click handler on the card: the whole card
 * contains other interactive things — slices, legend rows — and making the
 * container clickable too would mean every slice click also tried to
 * expand, and would leave a keyboard user with no way to tell the two
 * apart.
 */
export function ExpandButton({ chartName, onClick }: ExpandButtonProps) {
  return (
    <button
      type="button"
      className={styles.button}
      onClick={onClick}
      aria-label={`Expand ${chartName}`}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path
          d="M6 2H2v4M10 14h4v-4M14 6V2h-4M2 10v4h4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={styles.label}>Expand</span>
    </button>
  );
}
