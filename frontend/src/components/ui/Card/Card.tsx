import { clsx } from "clsx";
import type { HTMLAttributes, ReactNode } from "react";

import styles from "./Card.module.css";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * `flat` sits directly on the canvas with a border only. `raised` lifts
   * off it with a shadow. Elevation is a prop rather than a one-off style
   * so cards stay consistent across the app.
   */
  elevation?: "flat" | "raised";
  padding?: "none" | "sm" | "md" | "lg";
  children: ReactNode;
}

export function Card({
  elevation = "flat",
  padding = "md",
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={clsx(
        styles.card,
        styles[elevation],
        styles[`p-${padding}`],
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  /** Sits under the title. Keep it to one line. */
  description?: ReactNode;
  /** Right-hand slot for a filter, a menu, or a "view all" link. */
  action?: ReactNode;
  /**
   * Heading level. Defaults to h3. Set it so the page's headings form a
   * correct outline — screen reader users navigate by heading level.
   */
  as?: "h2" | "h3" | "h4";
  className?: string;
}

export function CardHeader({
  title,
  description,
  action,
  as: Heading = "h3",
  className,
}: CardHeaderProps) {
  return (
    <div className={clsx(styles.header, className)}>
      <div className={styles.headerText}>
        <Heading className={styles.title}>{title}</Heading>
        {description ? <p className={styles.description}>{description}</p> : null}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}

export function CardBody({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx(styles.body, className)} {...rest}>
      {children}
    </div>
  );
}

export function CardFooter({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx(styles.footer, className)} {...rest}>
      {children}
    </div>
  );
}
