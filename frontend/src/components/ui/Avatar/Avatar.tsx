import { clsx } from "clsx";

import styles from "./Avatar.module.css";

export interface AvatarProps {
  /** Full name. Initials are derived from it. */
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Initials in a tinted circle, for merchants that have no logo.
 *
 * Purely decorative — the merchant's name is always rendered beside it, so
 * this is `aria-hidden` and adds nothing for a screen reader to repeat.
 */

/**
 * Picks a colour from the chart palette, deterministically, from the name.
 *
 * A hash rather than a random pick or an index: the same merchant must get
 * the same colour on every render, on every page, and on the server as well
 * as the client — a random choice would differ between the server render
 * and hydration and trip a mismatch.
 *
 * djb2, which is short, has good distribution over short strings, and needs
 * no dependency.
 */
function paletteSlot(name: string, slots: number): number {
  let hash = 5381;
  for (let i = 0; i < name.length; i += 1) {
    // `| 0` keeps this in 32-bit integer space; without it the value
    // drifts into float territory and the distribution degrades.
    hash = ((hash << 5) + hash + name.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % slots;
}

/**
 * Up to two initials.
 *
 * Words shorter than two characters are skipped, so "Cult.fit" yields "C"
 * rather than "C." and "Blue Tokai Coffee Roasters" yields "BT" rather than
 * the full four.
 */
function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .split(" ")
    .filter(Boolean);

  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function Avatar({ name, size = "md", className }: AvatarProps) {
  const slot = paletteSlot(name, 8) + 1;

  return (
    <span
      aria-hidden="true"
      className={clsx(styles.avatar, styles[size], className)}
      style={{
        // The palette hue at low alpha for the fill, full strength for the
        // text — so the chip tints the surface rather than sitting on it as
        // a solid block, and the initials stay legible in both themes.
        // color-mix keeps this to one variable rather than sixteen.
        color: `var(--chart-${slot})`,
        backgroundColor: `color-mix(in oklab, var(--chart-${slot}) 14%, transparent)`,
      }}
    >
      {initials(name)}
    </span>
  );
}
