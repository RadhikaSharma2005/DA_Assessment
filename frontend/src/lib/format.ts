/**
 * Display formatting.
 *
 * The `Intl` formatters are created once at module scope rather than
 * inside a render. Constructing one is comparatively expensive, and a
 * table redrawing 50 rows would otherwise build 50 of them per paint.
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
 * "₹912" — for dense table cells, where the paise add noise without
 * adding information.
 */
export function formatRupees(amount: number): string {
  return rupeesCompact.format(amount);
}

/** "₹912.62" — for detail views, where the exact figure matters. */
export function formatRupeesExact(amount: number): string {
  return rupeesExact.format(amount);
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
