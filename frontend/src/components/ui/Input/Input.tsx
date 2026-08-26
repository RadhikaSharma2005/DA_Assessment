"use client";

import { clsx } from "clsx";
import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { useId } from "react";

import styles from "./Input.module.css";

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label: string;
  /**
   * Hides the label visually but keeps it for screen readers. Use when a
   * placeholder or icon already makes the purpose obvious — a placeholder
   * alone is never an accessible label, because it disappears on typing.
   */
  hideLabel?: boolean;
  leadingIcon?: ReactNode;
  /** Renders a clear button when there is a value. */
  onClear?: () => void;
  hint?: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;
}

export function Input({
  label,
  hideLabel = false,
  leadingIcon,
  onClear,
  hint,
  error,
  className,
  id,
  value,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const hasValue = value !== undefined && value !== "";

  return (
    <div className={clsx(styles.field, className)}>
      <label
        htmlFor={inputId}
        className={clsx(styles.label, hideLabel && "srOnly")}
      >
        {label}
      </label>

      <div className={clsx(styles.control, error && styles.controlError)}>
        {leadingIcon ? (
          <span className={styles.leading} aria-hidden="true">
            {leadingIcon}
          </span>
        ) : null}

        <input
          id={inputId}
          value={value}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? messageId : undefined}
          {...rest}
        />

        {onClear && hasValue ? (
          <button
            type="button"
            className={styles.clear}
            onClick={onClear}
            aria-label={`Clear ${label.toLowerCase()}`}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        ) : null}
      </div>

      {hint || error ? (
        <p
          id={messageId}
          className={clsx(styles.message, error && styles.messageError)}
          // Errors must be announced when they appear, not only when the
          // field is next focused.
          role={error ? "alert" : undefined}
        >
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}
