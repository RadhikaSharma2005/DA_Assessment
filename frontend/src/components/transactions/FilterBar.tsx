"use client";

import { useEffect, useState } from "react";

import { Badge, Button, Input, Select } from "@/components/ui";
import type { TransactionQuery } from "@/lib/api/transactions";
import type { TransactionStatus } from "@/types/transaction";
import styles from "./FilterBar.module.css";

const STATUS_OPTIONS: { value: TransactionStatus; label: string }[] = [
  { value: "SUCCESS", label: "Success" },
  { value: "PENDING", label: "Pending" },
  { value: "FAILED", label: "Failed" },
];

export interface FilterBarProps {
  filters: TransactionQuery;
  onChange: (filters: TransactionQuery) => void;
  /** From /transactions/facets — the categories actually in the data. */
  categories: string[];
  /** Server-reported match count, so the user sees the effect at once. */
  resultCount: number;
  isLoading?: boolean;
}

/** True when something is narrowing the result set. */
function hasActiveFilters(f: TransactionQuery): boolean {
  return Boolean(
    f.search?.trim() ||
      f.category?.length ||
      f.status?.length ||
      f.dateFrom ||
      f.dateTo ||
      f.amountMin != null ||
      f.amountMax != null,
  );
}

/** How many groups are narrowing it, for the Clear button's count. */
function countActiveFilters(f: TransactionQuery): number {
  let n = 0;
  if (f.search?.trim()) n += 1;
  if (f.category?.length) n += 1;
  if (f.status?.length) n += 1;
  if (f.dateFrom || f.dateTo) n += 1;
  if (f.amountMin != null || f.amountMax != null) n += 1;
  return n;
}

const SearchIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="m10.5 10.5 3 3"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export function FilterBar({
  filters,
  onChange,
  categories,
  resultCount,
  isLoading = false,
}: FilterBarProps) {
  /**
   * The search box is a local controlled input, mirrored up on a delay.
   *
   * Typing must feel instant, but re-filtering on every keystroke is
   * wasted work — and once this is a network request, it would fire one
   * per character. Local state keeps the field responsive; the debounce
   * below pushes the value up once typing pauses.
   */
  const [searchDraft, setSearchDraft] = useState(filters.search ?? "");

  useEffect(() => {
    // Nothing to do when the draft already matches — this also stops the
    // effect from looping when the parent echoes the value back down.
    if (searchDraft === (filters.search ?? "")) return;

    const timer = setTimeout(() => {
      onChange({ ...filters, search: searchDraft });
    }, 250);

    // Cleanup cancels the pending update, so only the last keystroke in a
    // burst survives. This is the whole debounce.
    return () => clearTimeout(timer);
  }, [searchDraft, filters, onChange]);

  // Keeps the field in step when the parent resets filters from elsewhere,
  // such as the Clear button or a chart click.
  useEffect(() => {
    setSearchDraft(filters.search ?? "");
  }, [filters.search]);

  const activeCount = countActiveFilters(filters);
  const isFiltered = hasActiveFilters(filters);

  function toggleStatus(status: TransactionStatus) {
    const current = filters.status ?? [];
    const next = current.includes(status)
      ? current.filter((s) => s !== status)
      : [...current, status];
    onChange({ ...filters, status: next });
  }

  /** Empty string from a number input means "no bound", not zero. */
  function parseAmount(raw: string): number | null {
    if (raw.trim() === "") return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  }

  return (
    <div className={styles.root}>
      <div className={styles.topRow}>
        <Input
          label="Search merchants"
          hideLabel
          type="search"
          placeholder="Search merchants…"
          value={searchDraft}
          leadingIcon={<SearchIcon />}
          onChange={(event) => setSearchDraft(event.target.value)}
          onClear={() => setSearchDraft("")}
          className={styles.search}
        />

        <Select
          label="Category"
          hideLabel
          placeholder="All categories"
          value={filters.category?.[0] ?? ""}
          options={categories.map((c) => ({ value: c, label: c }))}
          disabled={isLoading}
          onChange={(event) =>
            onChange({
              ...filters,
              // Single-select for now; the model is an array so multi-select
              // is a UI change rather than a data change.
              category: event.target.value ? [event.target.value] : [],
            })
          }
          className={styles.category}
        />

        {isFiltered ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onChange({})
            }
          >
            Clear{activeCount > 1 ? ` (${activeCount})` : ""}
          </Button>
        ) : null}
      </div>

      <div className={styles.bottomRow}>
        <fieldset className={styles.statusGroup}>
          <legend className={styles.legend}>Status</legend>
          <div className={styles.statusButtons}>
            {STATUS_OPTIONS.map((option) => {
              const isOn = (filters.status ?? []).includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  // aria-pressed makes a plain button announce as a toggle
                  // with an on/off state.
                  aria-pressed={isOn}
                  className={styles.statusChip}
                  onClick={() => toggleStatus(option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className={styles.rangeGroup}>
          <Input
            label="From"
            type="date"
            value={filters.dateFrom ?? ""}
            // Chrome allows typing a date outside the range; max/min stop
            // an end date earlier than the start.
            max={filters.dateTo ?? undefined}
            onChange={(event) =>
              onChange({ ...filters, dateFrom: event.target.value || null })
            }
            className={styles.dateField}
          />
          <Input
            label="To"
            type="date"
            value={filters.dateTo ?? ""}
            min={filters.dateFrom ?? undefined}
            onChange={(event) =>
              onChange({ ...filters, dateTo: event.target.value || null })
            }
            className={styles.dateField}
          />
        </div>

        <div className={styles.rangeGroup}>
          <Input
            label="Min ₹"
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="0"
            value={filters.amountMin ?? ""}
            onChange={(event) =>
              onChange({
                ...filters,
                amountMin: parseAmount(event.target.value),
              })
            }
            className={styles.amountField}
          />
          <Input
            label="Max ₹"
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Any"
            value={filters.amountMax ?? ""}
            onChange={(event) =>
              onChange({
                ...filters,
                amountMax: parseAmount(event.target.value),
              })
            }
            className={styles.amountField}
          />
        </div>
      </div>

      <p className={styles.resultCount} role="status" aria-live="polite">
        <Badge tone={isFiltered ? "brand" : "neutral"} size="sm">
          {resultCount.toLocaleString("en-IN")}
        </Badge>
        {resultCount === 1 ? "transaction" : "transactions"}
        {isFiltered ? " match your filters" : ""}
      </p>
    </div>
  );
}
