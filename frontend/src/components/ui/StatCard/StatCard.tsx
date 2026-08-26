import { clsx } from "clsx";
import type { ReactNode } from "react";

import { Card } from "@/components/ui/Card/Card";
import { Skeleton } from "@/components/ui/Skeleton/Skeleton";
import styles from "./StatCard.module.css";

export interface StatCardProps {
  /** Short, uppercase in the UI. e.g. "Total spent". */
  label: string;

  /**
   * Pre-formatted for display — "₹48,320", not 48320. Formatting is the
   * caller's job, which keeps this component free of any currency or
   * locale knowledge.
   */
  value: ReactNode;

  /** Secondary line under the value. e.g. "This month". */
  note?: ReactNode;

  /** Right-hand slot, typically a Badge. */
  accessory?: ReactNode;

  /** Swaps the value for a placeholder of the same height. */
  isLoading?: boolean;

  /**
   * Colour of the rule down the card's leading edge.
   *
   * Purely decorative — it groups the cards visually without encoding
   * anything a reader would otherwise miss.
   */
  accent?: "brand" | "coin" | "none";

  className?: string;
}

/**
 * A single headline metric.
 *
 * Domain-free: it takes an already-formatted string and renders it. It
 * knows nothing about rupees, coins or transactions, so the same component
 * serves the dashboard and the rewards page.
 */
export function StatCard({
  label,
  value,
  note,
  accessory,
  isLoading = false,
  accent = "brand",
  className,
}: StatCardProps) {
  return (
    <Card
      elevation="raised"
      className={clsx(styles.card, styles[`accent-${accent}`], className)}
    >
      <div className={styles.head}>
        <p className={styles.label}>{label}</p>
        {accessory ? <div className={styles.accessory}>{accessory}</div> : null}
      </div>

      {isLoading ? (
        // Matching the value's height keeps the card from resizing when
        // the real number arrives.
        <Skeleton className={styles.valueSkeleton} width="60%" />
      ) : (
        <p className={styles.value}>{value}</p>
      )}

      {note ? <p className={styles.note}>{note}</p> : null}
    </Card>
  );
}
