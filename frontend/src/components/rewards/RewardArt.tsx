import styles from "./RewardArt.module.css";

/**
 * Illustrated header art for a reward card.
 *
 * Drawn rather than photographed. A photo would need an external host —
 * breaking the app offline, requiring remote-image configuration, and
 * carrying a licence — and stock imagery reads as placeholder. These are
 * stroke drawings in `currentColor`, so they inherit the card's tint and
 * work in both themes without a second asset.
 */

export type RewardArtKind =
  | "coffee"
  | "food"
  | "streaming"
  | "cashback"
  | "shopping"
  | "travel"
  | "gift";

/**
 * Chooses the drawing from the reward's own text.
 *
 * Keyed off keywords rather than a hardcoded id map, so a reward added to
 * the catalogue later gets sensible art without a code change here. The
 * `kind` is the fallback, and `gift` the fallback of last resort.
 */
export function artKindFor(reward: {
  id: string;
  name: string;
  kind: string;
}): RewardArtKind {
  const haystack = `${reward.id} ${reward.name}`.toLowerCase();

  if (/coffee|caf|barista|brew/.test(haystack)) return "coffee";
  if (/food|dining|meal|restaurant|swiggy|zomato/.test(haystack)) return "food";
  if (/stream|netflix|spotify|music|video/.test(haystack)) return "streaming";
  if (/cashback|statement|refund/.test(haystack)) return "cashback";
  if (/shop|retail|amazon|flipkart|myntra/.test(haystack)) return "shopping";
  if (/travel|flight|hotel|trip/.test(haystack)) return "travel";

  if (reward.kind === "cashback") return "cashback";
  if (reward.kind === "subscription") return "streaming";
  return "gift";
}

/** Which palette slot each drawing sits on. */
const ART_TONE: Record<RewardArtKind, number> = {
  coffee: 2,
  food: 4,
  streaming: 7,
  cashback: 3,
  shopping: 1,
  travel: 5,
  gift: 6,
};

const DRAWINGS: Record<RewardArtKind, React.ReactNode> = {
  coffee: (
    <>
      {/* Cup, handle and saucer. */}
      <path d="M14 26h24v12a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10V26Z" />
      <path d="M38 30h4a5 5 0 0 1 0 10h-4" />
      <path d="M10 52h34" />
      {/* Steam. */}
      <path d="M22 12c0 3-3 3-3 6s3 3 3 6" />
      <path d="M30 10c0 3-3 3-3 6s3 3 3 6" />
    </>
  ),
  food: (
    <>
      {/* Bowl with a lip, and chopsticks resting across it. */}
      <path d="M8 28h40a20 20 0 0 1-20 20 20 20 0 0 1-20-20Z" />
      <path d="M4 28h48" />
      <path d="M34 22 52 8" />
      <path d="M38 26 56 12" />
      {/* Steam. */}
      <path d="M20 18c0-3 3-3 3-6" />
      <path d="M28 18c0-3 3-3 3-6" />
    </>
  ),
  streaming: (
    <>
      {/* Screen with a play triangle, on a stand. */}
      <rect x="6" y="12" width="48" height="30" rx="4" />
      <path d="M26 22l10 5-10 5V22Z" />
      <path d="M22 50h16" />
      <path d="M30 42v8" />
    </>
  ),
  cashback: (
    <>
      {/* Card with a stripe, and an arrow curving back to it. */}
      <rect x="6" y="16" width="40" height="26" rx="4" />
      <path d="M6 25h40" />
      <path d="M14 34h8" />
      {/* The "back" in cashback. */}
      <path d="M50 30a12 12 0 0 1-12 12" />
      <path d="M42 38l-4 4 4 4" />
    </>
  ),
  shopping: (
    <>
      {/* Bag with handles. */}
      <path d="M12 20h36l3 30a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4l3-30Z" />
      <path d="M22 26v-6a8 8 0 0 1 16 0v6" />
    </>
  ),
  travel: (
    <>
      {/* Paper plane with its flight path. */}
      <path d="M54 10 8 28l18 6 4 16 8-14 16-26Z" />
      <path d="M26 34 54 10" />
      <path d="M8 48c6-3 12-3 18 0" />
    </>
  ),
  gift: (
    <>
      {/* Box with a ribbon and bow. */}
      <rect x="8" y="24" width="44" height="26" rx="3" />
      <path d="M6 24h48" />
      <path d="M30 24v26" />
      <path d="M30 24c-8 0-12-3-12-7a5 5 0 0 1 10-1c1 3 2 6 2 8Z" />
      <path d="M30 24c8 0 12-3 12-7a5 5 0 0 0-10-1c-1 3-2 6-2 8Z" />
    </>
  ),
};

export interface RewardArtProps {
  kind: RewardArtKind;
  /** Dimmed along with the rest of a withdrawn card. */
  muted?: boolean;
}

export function RewardArt({ kind, muted = false }: RewardArtProps) {
  const slot = ART_TONE[kind];

  return (
    <div
      // Decorative: the reward's name and description say what it is.
      aria-hidden="true"
      className={styles.art}
      data-muted={muted || undefined}
      style={{
        // One palette slot drives both the wash and the line colour, so a
        // new drawing only needs a slot number.
        color: `var(--chart-${slot})`,
        backgroundImage: `radial-gradient(120% 100% at 50% 130%, color-mix(in oklab, var(--chart-${slot}) 22%, transparent), transparent 70%)`,
      }}
    >
      <svg
        viewBox="0 0 60 60"
        className={styles.drawing}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
      >
        {DRAWINGS[kind]}
      </svg>
    </div>
  );
}
