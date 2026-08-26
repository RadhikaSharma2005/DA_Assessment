/**
 * Display formatting.
 *
 * Amounts arrive from the API as strings — Postgres NUMERIC serialised by
 * Pydantic — so these helpers accept `string | number` and convert only at
 * the point of display. Converting earlier would reintroduce the float
 * rounding the NUMERIC column exists to prevent.
 *
 * The `Intl` formatters are built once at module scope. Constructing one is
 * comparatively expensive, and a table drawing 25 rows would otherwise
 * build 25 per paint.
 */

const rupeesCompact = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const rupeesExact = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateShort = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
});

const dateFull = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const dateTimeFull = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Indian compact notation: 6,19,01,381 becomes "6.2Cr".
 *
 * `en-IN` compacts to thousands, lakh and crore rather than K/M/B, which
 * is what a rupee figure should read as.
 */
const rupeesShort = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

const monthLabel = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "2-digit",
});

function toNumber(value: string | number): number {
  return typeof value === "number" ? value : Number(value);
}

/** "₹912" — for dense table cells, where paise add noise but no meaning. */
export function formatRupees(value: string | number): string {
  return rupeesCompact.format(toNumber(value));
}

/** "₹912.62" — for detail views, where the exact figure matters. */
export function formatRupeesExact(value: string | number): string {
  return rupeesExact.format(toNumber(value));
}

/**
 * "₹6.2Cr" — for tight spaces such as the donut's hole, where the full
 * figure would spill across the ring and stop being readable at all.
 *
 * Only for display in constrained places. Anywhere with room shows the
 * full number.
 */
export function formatRupeesShort(value: string | number): string {
  return rupeesShort.format(toNumber(value));
}

/** "03 Oct" */
export function formatDateShort(iso: string): string {
  return dateShort.format(new Date(iso));
}

/** "03 Oct 2025" */
export function formatDate(iso: string): string {
  return dateFull.format(new Date(iso));
}

/** "03 Oct 2025, 09:03 pm" */
export function formatDateTime(iso: string): string {
  return dateTimeFull.format(new Date(iso));
}

/**
 * "Apr 25" from "2025-04".
 *
 * Date.UTC avoids the local-timezone shift that `new Date(y, m)` would
 * introduce, which can move a month boundary by a day.
 */
export function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return monthLabel.format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

/** Plain integers with Indian digit grouping: 2,56,385. */
export function formatCount(value: number): string {
  return value.toLocaleString("en-IN");
}
