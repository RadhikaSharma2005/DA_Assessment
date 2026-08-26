"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui";
import styles from "./DemoTour.module.css";

/**
 * A silent, self-driving walkthrough of the dashboard.
 *
 * Not a recording. Each step applies real state to the real app — a real
 * filter, a real sort, a real request to the API — and a caption explains
 * what just happened. So it cannot drift out of date the way a video
 * would: if the app changes, the tour changes with it.
 *
 * Captions rather than narration, so it reads with the sound off.
 */

export interface DemoStep {
  title: string;
  /** One or two sentences. Read in about the step's duration. */
  body: string;
  /** Applies this step's state. Must be idempotent — it may re-run. */
  apply: () => void;
  /** Milliseconds to hold before advancing. */
  hold?: number;
}

const DEFAULT_HOLD = 5200;

export interface DemoTourProps {
  steps: DemoStep[];
  onExit: () => void;
}

export function DemoTour({ steps, onExit }: DemoTourProps) {
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  // Restarts the progress animation on each step; without a changing key
  // the CSS animation would continue from where it was.
  const [runId, setRunId] = useState(0);

  const step = steps[index];
  const hold = step?.hold ?? DEFAULT_HOLD;
  const isLast = index === steps.length - 1;

  /**
   * `apply` is called from an effect keyed on the index rather than in the
   * click handler, so arriving at a step by any route — auto-advance,
   * Next, Back — puts the app in the same state.
   */
  const applyRef = useRef(step?.apply);
  applyRef.current = step?.apply;

  useEffect(() => {
    applyRef.current?.();
    setRunId((n) => n + 1);
  }, [index]);

  const next = useCallback(() => {
    setIndex((i) => (i < steps.length - 1 ? i + 1 : i));
  }, [steps.length]);

  const back = useCallback(() => {
    setIndex((i) => (i > 0 ? i - 1 : i));
  }, []);

  // Auto-advance. Cleared while paused and on the final step, which waits
  // for the viewer rather than exiting on its own.
  useEffect(() => {
    if (isPaused || isLast) return;
    const timer = setTimeout(next, hold);
    return () => clearTimeout(timer);
  }, [index, isPaused, isLast, hold, next]);

  // Escape exits, arrows step. Capture phase so the tour answers first.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onExit();
      } else if (event.key === "ArrowRight") {
        setIsPaused(true);
        next();
      } else if (event.key === "ArrowLeft") {
        setIsPaused(true);
        back();
      } else if (event.key === " ") {
        event.preventDefault();
        setIsPaused((p) => !p);
      }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [next, back, onExit]);

  if (!step) return null;

  return (
    // Deliberately not a dialog and not focus-trapped: the point is to
    // watch the dashboard behind it change. It floats out of the way and
    // never covers the content it is describing.
    <aside
      className={styles.tour}
      aria-live="polite"
      aria-label="Guided walkthrough"
    >
      <div className={styles.progressTrack}>
        <div
          key={runId}
          className={styles.progressFill}
          style={{
            animationDuration: `${hold}ms`,
            animationPlayState: isPaused || isLast ? "paused" : "running",
          }}
        />
      </div>

      <div className={styles.inner}>
        <div className={styles.meta}>
          <span className={styles.counter}>
            {index + 1} / {steps.length}
          </span>
          <button
            type="button"
            className={styles.exit}
            onClick={onExit}
            aria-label="Exit the walkthrough"
          >
            Exit
          </button>
        </div>

        <h2 className={styles.title}>{step.title}</h2>
        <p className={styles.body}>{step.body}</p>

        <div className={styles.controls}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setIsPaused(true);
              back();
            }}
            disabled={index === 0}
          >
            Back
          </Button>

          {!isLast ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setIsPaused((p) => !p)}
            >
              {isPaused ? "Play" : "Pause"}
            </Button>
          ) : null}

          {isLast ? (
            <Button size="sm" onClick={onExit}>
              Done
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => {
                setIsPaused(true);
                next();
              }}
            >
              Next
            </Button>
          )}
        </div>
      </div>
    </aside>
  );
}
