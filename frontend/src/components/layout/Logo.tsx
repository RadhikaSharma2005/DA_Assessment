import { clsx } from "clsx";

import styles from "./Logo.module.css";

export interface LogoProps {
  size?: "sm" | "md";
  className?: string;
}

/**
 * The tally mark: four strokes with the fifth struck across them.
 *
 * The same drawing as `app/icon.svg`, which is served as the favicon.
 * Duplicated rather than shared because that file is fetched standalone by
 * the browser and cannot import from the component tree — but the geometry
 * is identical, so the tab icon and the header read as one mark.
 *
 * Decorative: the wordmark beside it carries the name.
 */
export function Logo({ size = "md", className }: LogoProps) {
  return (
    <span className={clsx(styles.mark, styles[size], className)} aria-hidden="true">
      <svg viewBox="0 0 32 32" width="100%" height="100%" focusable="false">
        <g
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        >
          <path d="M10 9.5v13" />
          <path d="M15 9.5v13" />
          <path d="M20 9.5v13" />
          <path d="M7.5 22.5 22.5 9.5" />
        </g>
      </svg>
    </span>
  );
}
