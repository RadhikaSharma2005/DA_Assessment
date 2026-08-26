import { clsx } from "clsx";
import type { CSSProperties } from "react";

import styles from "./Skeleton.module.css";

export interface SkeletonProps {
  /** `text` matches a line of copy, `block` fills a region, `circle` an avatar. */
  shape?: "text" | "block" | "circle";
  width?: string | number;
  height?: string | number;
  className?: string;
}

/**
 * Placeholder shown while real content loads.
 *
 * Skeletons are `aria-hidden`: a screen reader should hear the loading
 * status announced once by the container's `aria-busy`, not hear a dozen
 * meaningless placeholder nodes.
 */
export function Skeleton({ shape = "text", width, height, className }: SkeletonProps) {
  const style: CSSProperties = {};
  if (width !== undefined) style.width = typeof width === "number" ? `${width}px` : width;
  if (height !== undefined) {
    style.height = typeof height === "number" ? `${height}px` : height;
  }

  return (
    <span
      aria-hidden="true"
      className={clsx(styles.skeleton, styles[shape], className)}
      style={style}
    />
  );
}

export interface SkeletonTextProps {
  /** Number of lines to render. */
  lines?: number;
  className?: string;
}

/**
 * A paragraph-shaped run of skeleton lines. The last line is rendered
 * short, which is what makes a block of placeholders read as text rather
 * than as a grey rectangle.
 */
export function SkeletonText({ lines = 3, className }: SkeletonTextProps) {
  return (
    <span className={clsx(styles.stack, className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} shape="text" width={i === lines - 1 ? "60%" : "100%"} />
      ))}
    </span>
  );
}
