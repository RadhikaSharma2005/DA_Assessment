import { clsx } from "clsx";
import styles from "./Spinner.module.css";

export interface SpinnerProps {
  /** Matches the surrounding type scale. */
  size?: "sm" | "md" | "lg";
  /**
   * Announced to screen readers. Pass `null` when a parent already
   * communicates the loading state (e.g. a button with `aria-busy`), so the
   * status is not read out twice.
   */
  label?: string | null;
  className?: string;
}

export function Spinner({ size = "md", label = "Loading", className }: SpinnerProps) {
  return (
    <span
      className={clsx(styles.spinner, styles[size], className)}
      role={label ? "status" : undefined}
      aria-hidden={label ? undefined : true}
    >
      {label ? <span className="srOnly">{label}</span> : null}
    </span>
  );
}
