"use client";

import type { ReactNode } from "react";

import { Card, CardBody, CardHeader } from "@/components/ui";
import styles from "./ExpandableChartCard.module.css";

export interface ExpandableChartCardProps {
  title: string;
  description: string;
  /** Right-hand slot, e.g. a Clear button for the active filter. */
  action?: ReactNode;
  onExpand: () => void;
  children: ReactNode;
}

/**
 * Anything the chart itself owns. A click landing inside one of these is
 * that control's business — a slice filters, a legend row filters, a
 * button does its own job — and must not also expand the card.
 */
const INTERACTIVE = 'button, a, input, select, textarea, svg, [role="button"]';

/**
 * A chart card where clicking the surface — but not the chart — expands it.
 *
 * The card cannot simply be a `<button>`: it contains buttons already, and
 * nesting interactive elements is invalid and unusable with a screen
 * reader. So the two audiences are served separately.
 *
 *   Pointer users  click anywhere on the card that is not the chart.
 *   Keyboard users tab to the title, which is a real button.
 *
 * Both call the same handler, and the title carries the accessible name,
 * so nothing depends on being able to click a region.
 */
export function ExpandableChartCard({
  title,
  description,
  action,
  onExpand,
  children,
}: ExpandableChartCardProps) {
  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    // The chart and its controls handle their own clicks.
    if (target.closest(INTERACTIVE)) return;

    // Finishing a text selection inside the card should not also expand
    // it — the user was reading a figure, not asking for a bigger view.
    if (window.getSelection()?.toString()) return;

    onExpand();
  }

  return (
    <Card
      padding="none"
      className={styles.card}
      onClick={handleClick}
      // Not role="button": the card contains its own buttons, and claiming
      // to be one would flatten them for assistive technology. It is a
      // convenience target for pointers; the title below is the real
      // control.
      data-expandable="true"
    >
      <CardHeader
        as="h3"
        title={
          <button
            type="button"
            className={styles.titleButton}
            onClick={onExpand}
            aria-label={`Expand ${title}`}
          >
            <span>{title}</span>
            <svg
              className={styles.icon}
              viewBox="0 0 16 16"
              width="13"
              height="13"
              aria-hidden="true"
            >
              <path
                d="M6 2H2v4M10 14h4v-4M14 6V2h-4M2 10v4h4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        }
        description={description}
        action={action}
      />
      <CardBody>{children}</CardBody>
    </Card>
  );
}
