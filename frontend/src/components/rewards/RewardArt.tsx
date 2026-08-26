"use client";

import Image from "next/image";
import { useState } from "react";

import styles from "./RewardArt.module.css";

/**
 * Full-bleed artwork for a reward card.
 *
 * A photograph, with a drawn scene behind it as a fallback.
 *
 * The photo is hotlinked from Unsplash's CDN rather than bundled, so the
 * repository stays small and no image is redistributed. The cost is a
 * dependency on a third party: if the host is unreachable — a reviewer
 * offline, a blocked network, a changed URL — every card would show a
 * broken image.
 *
 * So the illustration stays. If the photo fails to load, `onError` swaps
 * to the drawn scene for that card and the page still looks finished.
 * Neither approach alone was right: the photo carries the appeal, the
 * drawing carries the guarantee.
 *
 * Scene colours are literal hex rather than tokens. A scene is a
 * composition whose parts relate to each other — a highlight has to stay
 * lighter than the shape beneath it — and routing that through semantic
 * tokens would break the relationship the moment a token moved. The band
 * is its own colour world; everything around it uses tokens as normal.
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
 * Chooses the scene from the reward's own text.
 *
 * Keyed off keywords rather than a hardcoded id map, so a reward added to
 * the catalogue later gets sensible art with no change here. `kind` is the
 * fallback and `gift` the last resort.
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

interface Scene {
  /** The two ends of the fallback gradient. */
  from: string;
  to: string;
  body: React.ReactNode;
  /** Unsplash photo id. */
  photo: string;
  /** Describes the photo, for the fallback's benefit and for search. */
  alt: string;
}

/**
 * Unsplash's CDN resizes and re-encodes on demand, so the browser is sent
 * a 600px-wide image rather than the original multi-megabyte file.
 *
 * `auto=format` serves AVIF or WebP where the browser accepts it, `fit=crop`
 * keeps the subject centred at our aspect ratio, and `q=70` is the point
 * where further compression starts to show.
 */
function photoUrl(id: string): string {
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=600&q=70`;
}

/**
 * Every scene draws into a 200x120 box and bleeds past its edges, so the
 * composition is cropped by the card rather than floating inside it.
 */
const SCENES: Record<RewardArtKind, Scene> = {
  coffee: {
    from: "#c98a4b",
    to: "#6b3f1d",
    photo: "1511920170033-f8396924c348",
    alt: "A cup of coffee on a wooden table",
    body: (
      <>
        {/* Light pooling behind the cup. */}
        <ellipse cx="100" cy="118" rx="76" ry="34" fill="#fff" opacity="0.12" />
        {/* Saucer. */}
        <ellipse cx="100" cy="103" rx="52" ry="11" fill="#2b1608" opacity="0.35" />
        <ellipse cx="100" cy="100" rx="48" ry="10" fill="#f6efe6" />
        {/* Cup body, tapering to the base. */}
        <path d="M66 52h68l-6 38a14 14 0 0 1-14 12H86a14 14 0 0 1-14-12L66 52Z" fill="#fdfaf5" />
        <path d="M72 52h20l-5 50h-1a14 14 0 0 1-14-12L72 52Z" fill="#fff" opacity="0.6" />
        {/* Handle. */}
        <path d="M134 60h9a15 15 0 0 1 0 30h-5" fill="none" stroke="#fdfaf5" strokeWidth="7" strokeLinecap="round" />
        {/* Crema. */}
        <ellipse cx="100" cy="53" rx="34" ry="7" fill="#8a5326" />
        <ellipse cx="100" cy="52" rx="30" ry="5.5" fill="#b9793d" />
        <ellipse cx="92" cy="51" rx="10" ry="2.5" fill="#d8a469" opacity="0.75" />
        {/* Steam. */}
        <path d="M88 34c0-8 7-8 7-16" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.55" />
        <path d="M104 30c0-9 8-8 8-17" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.4" />
      </>
    ),
  },

  food: {
    from: "#f4794a",
    to: "#a8232b",
    photo: "1585937421612-70a008356fbe",
    alt: "A spread of Indian dishes",
    body: (
      <>
        <ellipse cx="100" cy="120" rx="82" ry="36" fill="#fff" opacity="0.1" />
        {/* Chopsticks, behind the bowl. */}
        <path d="M126 34 168 6" stroke="#e8c49a" strokeWidth="5" strokeLinecap="round" />
        <path d="M132 40 174 12" stroke="#d9ae82" strokeWidth="5" strokeLinecap="round" />
        {/* Contents, mounded above the rim. */}
        <ellipse cx="100" cy="62" rx="46" ry="18" fill="#f7d9a6" />
        <ellipse cx="86" cy="58" rx="13" ry="7" fill="#fceccb" />
        <circle cx="118" cy="58" r="9" fill="#e0452f" />
        <circle cx="118" cy="56" r="3.5" fill="#f4796a" opacity="0.8" />
        <path d="M72 62c8-7 18-7 26 0" stroke="#4e9c4a" strokeWidth="5" strokeLinecap="round" fill="none" />
        {/* Bowl. */}
        <path d="M46 64h108a54 54 0 0 1-54 46 54 54 0 0 1-54-46Z" fill="#fdfaf5" />
        <path d="M46 64h26a54 54 0 0 0 22 45 54 54 0 0 1-48-45Z" fill="#fff" opacity="0.55" />
        <rect x="38" y="58" width="124" height="9" rx="4.5" fill="#eadfd2" />
        <rect x="38" y="58" width="124" height="4.5" rx="2.2" fill="#fff" opacity="0.7" />
      </>
    ),
  },

  streaming: {
    from: "#7d5bf0",
    to: "#221046",
    photo: "1578849278619-e73505e9610f",
    alt: "Popcorn in front of a lit screen",
    body: (
      <>
        {/* Glow behind the screen. */}
        <circle cx="100" cy="54" r="52" fill="#c4b2ff" opacity="0.18" />
        <circle cx="100" cy="54" r="34" fill="#dcd2ff" opacity="0.16" />
        {/* Screen. */}
        <rect x="44" y="20" width="112" height="70" rx="9" fill="#150a2e" />
        <rect x="48" y="24" width="104" height="62" rx="6" fill="#3a2170" />
        <rect x="48" y="24" width="104" height="26" rx="6" fill="#6a49c8" opacity="0.5" />
        {/* Play button. */}
        <circle cx="100" cy="55" r="20" fill="#fff" opacity="0.95" />
        <path d="M94 46l16 9-16 9V46Z" fill="#3a2170" />
        {/* Stand. */}
        <path d="M86 104h28l-3-14H89l-3 14Z" fill="#150a2e" opacity="0.75" />
        <rect x="74" y="102" width="52" height="7" rx="3.5" fill="#150a2e" opacity="0.55" />
      </>
    ),
  },

  cashback: {
    from: "#34c98a",
    to: "#0c5c48",
    photo: "1565371767810-ef913a6c8315",
    alt: "Indian rupee notes",
    body: (
      <>
        <ellipse cx="100" cy="120" rx="80" ry="34" fill="#fff" opacity="0.1" />
        {/* Coin stack. */}
        <ellipse cx="52" cy="96" rx="26" ry="9" fill="#b07d16" />
        <rect x="26" y="84" width="52" height="12" fill="#d9a222" />
        <ellipse cx="52" cy="84" rx="26" ry="9" fill="#f4c944" />
        <ellipse cx="52" cy="82" rx="18" ry="6" fill="#ffe08a" opacity="0.75" />
        {/* Card, tilted. */}
        <g transform="rotate(-11 118 54)">
          <rect x="76" y="26" width="96" height="60" rx="9" fill="#0b3d31" opacity="0.35" />
          <rect x="74" y="22" width="96" height="60" rx="9" fill="#fdfaf5" />
          <rect x="74" y="36" width="96" height="11" fill="#12604c" />
          <rect x="84" y="58" width="30" height="6" rx="3" fill="#9fc9bb" />
          <circle cx="150" cy="66" r="9" fill="#f4c944" opacity="0.9" />
          <circle cx="140" cy="66" r="9" fill="#34c98a" opacity="0.85" />
        </g>
        {/* Return arrow. */}
        <path d="M150 100a30 30 0 0 0 20-26" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.85" />
        <path d="M143 92l7 9 10-4" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
      </>
    ),
  },

  shopping: {
    from: "#4f8bf0",
    to: "#1e2a78",
    photo: "1483985988355-763728e1935b",
    alt: "Shopping bags being carried",
    body: (
      <>
        <ellipse cx="100" cy="120" rx="80" ry="34" fill="#fff" opacity="0.1" />
        {/* Back bag, offset for depth. */}
        <path d="M118 44h44l7 58a9 9 0 0 1-9 10h-40l-2-68Z" fill="#12205e" />
        {/* Front bag. */}
        <path d="M38 44h84l7 58a10 10 0 0 1-10 11H41a10 10 0 0 1-10-11l7-58Z" fill="#fdfaf5" />
        <path d="M38 44h22l-6 69H41a10 10 0 0 1-10-11l7-58Z" fill="#fff" opacity="0.55" />
        {/* Handles. */}
        <path d="M62 44V32a18 18 0 0 1 36 0v12" fill="none" stroke="#fdfaf5" strokeWidth="6" strokeLinecap="round" />
        <path d="M132 44V34a14 14 0 0 1 28 0v10" fill="none" stroke="#12205e" strokeWidth="6" strokeLinecap="round" />
        {/* Price tag. */}
        <path d="M74 66h22l14 14-18 18-18-18V66Z" fill="#f4c944" />
        <circle cx="84" cy="76" r="4" fill="#1e2a78" />
      </>
    ),
  },

  travel: {
    from: "#63b8f5",
    to: "#f0996a",
    photo: "1543797414-a0c3ad076f7c",
    alt: "An aircraft wing above the clouds",
    body: (
      <>
        {/* Low sun. */}
        <circle cx="152" cy="86" r="34" fill="#ffd28a" opacity="0.55" />
        <circle cx="152" cy="86" r="22" fill="#ffe3b0" />
        {/* Clouds. */}
        <g fill="#fff" opacity="0.85">
          <ellipse cx="44" cy="40" rx="22" ry="12" />
          <ellipse cx="62" cy="42" rx="16" ry="9" />
          <ellipse cx="30" cy="45" rx="14" ry="8" />
        </g>
        <g fill="#fff" opacity="0.5">
          <ellipse cx="150" cy="26" rx="18" ry="9" />
          <ellipse cx="164" cy="28" rx="12" ry="7" />
        </g>
        {/* Vapour trail. */}
        <path d="M18 96c34 6 62-6 88-34" stroke="#fff" strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" fill="none" opacity="0.85" />
        {/* Plane, climbing. */}
        <g transform="rotate(-20 112 58)">
          <path d="M84 58h52l22 6-22 6H84l-14-6 14-6Z" fill="#fdfaf5" />
          <path d="M104 58l-12-22h9l20 22h-17Z" fill="#e6ecf5" />
          <path d="M104 64l-12 22h9l20-22h-17Z" fill="#cdd8e8" />
          <circle cx="146" cy="64" r="3" fill="#1e2a78" opacity="0.6" />
        </g>
      </>
    ),
  },

  gift: {
    from: "#f07ab0",
    to: "#5b2a7a",
    // No photograph: this is the catch-all for a reward whose subject
    // is unknown, so a generic stock image would say less than the box.
    photo: "",
    alt: "A wrapped gift",
    body: (
      <>
        <ellipse cx="100" cy="120" rx="80" ry="34" fill="#fff" opacity="0.1" />
        {/* Box. */}
        <rect x="40" y="52" width="120" height="60" rx="6" fill="#fdfaf5" />
        <rect x="34" y="40" width="132" height="20" rx="6" fill="#fff" />
        <rect x="92" y="40" width="16" height="72" fill="#f4c944" />
        <rect x="34" y="40" width="132" height="9" rx="4.5" fill="#fff" opacity="0.7" />
        {/* Bow. */}
        <path d="M100 40c-14 0-24-5-24-13a9 9 0 0 1 18-2c3 6 5 11 6 15Z" fill="#f4c944" />
        <path d="M100 40c14 0 24-5 24-13a9 9 0 0 0-18-2c-3 6-5 11-6 15Z" fill="#f7d871" />
      </>
    ),
  },
};

export interface RewardArtProps {
  kind: RewardArtKind;
  /** Dimmed along with the rest of a withdrawn card. */
  muted?: boolean;
  /**
   * Loads the photo eagerly instead of lazily.
   *
   * Set for the cards in the first row. They are the page's main content
   * and are on screen at load, so deferring them only produces a visible
   * pop-in. Everything below the fold stays lazy, which is the point of
   * the default.
   */
  priority?: boolean;
}

export function RewardArt({
  kind,
  muted = false,
  priority = false,
}: RewardArtProps) {
  const scene = SCENES[kind];
  const [photoFailed, setPhotoFailed] = useState(false);
  const showPhoto = scene.photo !== "" && !photoFailed;

  // Unique per scene: two gradients sharing an id on one page would make
  // every card render the first one's colours.
  const gradientId = `reward-art-${kind}`;

  return (
    <div
      // Decorative: the reward's name and description already say what it
      // is, so a screen reader should not hear it twice.
      aria-hidden="true"
      className={styles.art}
      data-muted={muted || undefined}
    >
      {/* The drawing sits underneath, always rendered. It shows through
          while the photo is still loading and remains if it never
          arrives — so the band is never empty and never flashes. */}
      <svg
        className={styles.scene}
        viewBox="0 0 200 120"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor={scene.from} />
            <stop offset="1" stopColor={scene.to} />
          </linearGradient>
        </defs>

        <rect width="200" height="120" fill={`url(#${gradientId})`} />
        {scene.body}
      </svg>

      {showPhoto ? (
        <Image
          src={photoUrl(scene.photo)}
          alt={scene.alt}
          fill
          className={styles.photo}
          // The card is at most ~380px wide and never full-bleed on
          // desktop; telling Next this avoids requesting a 1920px asset.
          sizes="(max-width: 560px) 100vw, 380px"
          priority={priority}
          onError={() => setPhotoFailed(true)}
        />
      ) : null}
    </div>
  );
}
