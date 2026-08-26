"use client";

import { clsx } from "clsx";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import styles from "./Modal.module.css";

export interface ModalProps {
  isOpen: boolean;
  /** The modal never closes itself — it asks the parent to close it. */
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  /** Right-aligned action row pinned to the bottom. */
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /**
   * Set false during an in-flight operation the user must not interrupt,
   * such as a redemption that has already been sent to the server.
   */
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
}

/** Everything focusable, in DOM order. `:not([disabled])` skips dead controls. */
const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * A dialog with a genuine focus trap.
 *
 * Handles the four things that make a modal accessible rather than merely
 * visible:
 *
 *  1. Focus moves into the dialog when it opens.
 *  2. Tab and Shift+Tab cycle within it and cannot reach the page behind.
 *  3. Escape closes it.
 *  4. Focus returns to whatever opened it.
 *
 * Rendered through a portal so it escapes any ancestor `overflow` or
 * `transform`, either of which would clip a fixed-position element.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  closeOnBackdrop = true,
  closeOnEscape = true,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // Portals need a DOM node, which does not exist during server rendering.
  // Rendering nothing on the server and switching on after mount avoids a
  // hydration mismatch.
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => setIsMounted(true), []);

  const titleId = useId();
  const descriptionId = useId();

  /** Focus the first control inside, or the panel itself if there is none. */
  const focusFirst = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const focusable = panel.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (focusable.length > 0) {
      focusable[0].focus();
    } else {
      panel.focus();
    }
  }, []);

  // Remember the trigger, move focus in, and restore it on close.
  //
  // useLayoutEffect, and focusing directly rather than inside a
  // requestAnimationFrame: the portal's DOM is already committed by the
  // time this runs, and RAF callbacks do not fire in a tab that is not
  // producing frames — a modal opened while the tab is backgrounded would
  // never receive focus.
  useLayoutEffect(() => {
    if (!isOpen) return;

    const trigger = document.activeElement as HTMLElement | null;
    previouslyFocused.current = trigger;

    focusFirst();

    return () => {
      // Only pull focus back if it is still inside the dialog. If the user
      // has already moved on — clicked something else, or another overlay
      // took over — yanking focus would be the more disruptive act.
      const panel = panelRef.current;
      const focusStillInside =
        panel !== null && panel.contains(document.activeElement);

      if (focusStillInside || document.activeElement === document.body) {
        trigger?.focus?.();
      }
    };
  }, [isOpen, focusFirst]);

  // Lock background scroll. The attribute is read by a rule in globals.css.
  useEffect(() => {
    if (!isOpen) return;

    document.body.dataset.scrollLocked = "true";
    return () => {
      delete document.body.dataset.scrollLocked;
    };
  }, [isOpen]);

  // Escape to close, and the Tab cycle that forms the trap.
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && closeOnEscape) {
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;

      const focusable = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (focusable.length === 0) {
        // Nothing to tab between — keep focus on the panel.
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      // Wrap around at both ends. Without this, Tab from the last control
      // would land on the browser chrome or the page behind the overlay.
      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    // Capture phase, so the handler runs before anything inside the dialog
    // can swallow the key.
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, onClose, closeOnEscape]);

  if (!isMounted || !isOpen) return null;

  return createPortal(
    <div
      className={styles.backdrop}
      // Only a click that both starts and ends on the backdrop counts. A
      // drag that begins inside the panel and releases outside it should
      // not close the dialog.
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        className={clsx(styles.panel, styles[size])}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        // Focusable as a fallback when the dialog contains no controls.
        tabIndex={-1}
      >
        <div className={styles.header}>
          <div className={styles.headerText}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className={styles.description}>
                {description}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Close dialog"
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className={styles.body}>{children}</div>

        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
