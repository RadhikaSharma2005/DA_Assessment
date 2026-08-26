"use client";

import { clsx } from "clsx";
import type { ReactNode, Ref, SelectHTMLAttributes } from "react";
import { useId } from "react";

import styles from "./Select.module.css";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  label: string;
  hideLabel?: boolean;
  options: SelectOption[];
  /** Shown as a disabled first option representing "no choice". */
  placeholder?: string;
  leadingIcon?: ReactNode;
  ref?: Ref<HTMLSelectElement>;
}

/**
 * Wraps the native `<select>` rather than reimplementing it.
 *
 * A custom listbox would need roving focus, type-ahead, and its own
 * screen-reader semantics — and would still lose to the platform on
 * mobile, where the native control opens the OS picker. Styling the
 * native element keeps all of that for free.
 */
export function Select({
  label,
  hideLabel = false,
  options,
  placeholder,
  leadingIcon,
  className,
  id,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className={clsx(styles.field, className)}>
      <label
        htmlFor={selectId}
        className={clsx(styles.label, hideLabel && "srOnly")}
      >
        {label}
      </label>

      <div className={styles.control}>
        {leadingIcon ? (
          <span className={styles.leading} aria-hidden="true">
            {leadingIcon}
          </span>
        ) : null}

        <select id={selectId} className={styles.select} {...rest}>
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        {/* The native arrow is hidden by `appearance: none` so it can be
            replaced with one that follows the design system. */}
        <svg
          className={styles.chevron}
          viewBox="0 0 12 12"
          width="12"
          height="12"
          aria-hidden="true"
        >
          <path
            d="M2.5 4.5 6 8l3.5-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
