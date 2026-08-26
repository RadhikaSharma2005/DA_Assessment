import { ReactNode } from "react";
import styles from "./Badge.module.css";
import clsx from "clsx";

export type BadgeTone =
  | "neutral"
  | "success"
  | "pending"
  | "failed"
  | "brand"
  | "coin";


export interface BadgeProps {
  tone?: BadgeTone;
  size?: "sm" | "md";
  withDot?: boolean;
  children: ReactNode;
  className?: string;
}


export function Badge({ tone = "neutral",
  size = "md",
  withDot = false,
  children,
  className}:BadgeProps){
 return (
    <span className={clsx(styles.badge, styles[tone], styles[size], className)}>
      {withDot ? <span className={styles.dot} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
