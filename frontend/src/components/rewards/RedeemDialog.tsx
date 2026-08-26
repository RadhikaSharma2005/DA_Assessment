"use client";

import { Badge, Button, Modal } from "@/components/ui";
import { artKindFor, RewardArt } from "./RewardArt";
import { describeError, isApiError } from "@/lib/api/errors";
import type { RedeemResult, Reward } from "@/lib/api/rewards";
import { formatCount, formatRupeesExact } from "@/lib/format";
import styles from "./RedeemDialog.module.css";

export type RedeemPhase = "confirm" | "submitting" | "success" | "error";

export interface RedeemDialogProps {
  reward: Reward | null;
  phase: RedeemPhase;
  balance: number;
  result: RedeemResult | null;
  error: unknown;
  onConfirm: () => void;
  onRetry: () => void;
  onClose: () => void;
}

/**
 * The confirm step of the redeem flow, plus its outcome.
 *
 * One dialog rather than three: the user stays in the same surface from
 * "are you sure" through to "done", so there is no flash of the catalogue
 * between steps and no question about which reward the outcome refers to.
 */
export function RedeemDialog({
  reward,
  phase,
  balance,
  result,
  error,
  onConfirm,
  onRetry,
  onClose,
}: RedeemDialogProps) {
  if (!reward) return null;

  const isSubmitting = phase === "submitting";
  const balanceAfter = balance - reward.costCoins;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={
        phase === "success"
          ? "Reward redeemed"
          : phase === "error"
            ? "Redemption failed"
            : "Confirm redemption"
      }
      size="sm"
      // While the request is in flight the outcome is not yet known, so
      // dismissing would leave the user unsure whether it went through.
      closeOnBackdrop={!isSubmitting}
      closeOnEscape={!isSubmitting}
      footer={<Footer />}
    >
      {phase === "success" ? <SuccessBody /> : null}
      {phase === "error" ? <ErrorBody /> : null}
      {phase === "confirm" || isSubmitting ? <ConfirmBody /> : null}
    </Modal>
  );

  function ConfirmBody() {
    const r = reward!;
    // How much a coin is worth on this particular reward. Comparable
    // across the catalogue, which the cost alone is not — 400 coins for
    // ₹100 and 6,800 for ₹1,000 are not the same deal.
    const rupeesPerHundredCoins = (Number(r.valueRupees) / r.costCoins) * 100;

    return (
      <div className={styles.body}>
        {/* The same photograph as the card, so there is no doubt which
            reward is being confirmed. */}
        <div className={styles.hero}>
          <RewardArt kind={artKindFor(r)} />
        </div>

        <div className={styles.summary}>
          <p className={styles.rewardName}>{r.name}</p>
          <p className={styles.rewardDescription}>{r.description}</p>
        </div>

        <dl className={styles.facts}>
          <div className={styles.fact}>
            <dt>Worth</dt>
            <dd>{formatRupeesExact(r.valueRupees)}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Rate</dt>
            <dd>
              ≈ ₹{rupeesPerHundredCoins.toFixed(0)} per 100 coins
            </dd>
          </div>
          <div className={styles.fact}>
            <dt>Valid for</dt>
            <dd>
              {r.validityDays
                ? `${r.validityDays} days from redemption`
                : "No expiry"}
            </dd>
          </div>
          <div className={styles.fact}>
            <dt>Type</dt>
            <dd>
              <Badge tone="brand" size="sm">
                {r.kind}
              </Badge>
            </dd>
          </div>
        </dl>

        {r.terms ? (
          <div className={styles.terms}>
            <p className={styles.termsLabel}>Terms</p>
            <p className={styles.termsBody}>{r.terms}</p>
          </div>
        ) : null}

        {/* Showing the arithmetic removes any doubt about what the
            balance will be afterwards. */}
        <dl className={styles.ledger}>
          <div className={styles.ledgerRow}>
            <dt>Current balance</dt>
            <dd>{formatCount(balance)}</dd>
          </div>
          <div className={styles.ledgerRow}>
            <dt>This reward</dt>
            <dd className={styles.debit}>
              −{formatCount(reward!.costCoins)}
            </dd>
          </div>
          <div className={`${styles.ledgerRow} ${styles.ledgerTotal}`}>
            <dt>Balance after</dt>
            <dd>{formatCount(balanceAfter)}</dd>
          </div>
        </dl>

        <p className={styles.note}>Redemptions cannot be reversed.</p>
      </div>
    );
  }

  function SuccessBody() {
    return (
      <div className={styles.body}>
        <div className={styles.successMark} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28">
            <path
              d="m5 12.5 4.5 4.5L19 7.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <p className={styles.lead}>
          <strong>{reward!.name}</strong> is on its way. We&rsquo;ll email the
          details shortly.
        </p>

        <dl className={styles.ledger}>
          <div className={styles.ledgerRow}>
            <dt>Coins spent</dt>
            <dd className={styles.debit}>
              −{formatCount(result?.coinsSpent ?? 0)}
            </dd>
          </div>
          <div className={`${styles.ledgerRow} ${styles.ledgerTotal}`}>
            <dt>New balance</dt>
            <dd>{formatCount(result?.balanceAfter ?? 0)}</dd>
          </div>
        </dl>

        {result ? (
          <p className={styles.reference}>
            Reference <code>{result.id}</code>
          </p>
        ) : null}
      </div>
    );
  }

  function ErrorBody() {
    const { title, message } = describeError(error);

    return (
      // role="alert" so the failure is announced immediately rather than
      // waiting for focus to reach it.
      <div className={styles.body} role="alert">
        <div className={styles.errorMark} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28">
            <path
              d="M12 7.5v6M12 16.8v.2"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <p className={styles.errorTitle}>{title}</p>
        <p className={styles.lead}>{message}</p>

        {/* The reassurance that matters most after a failure: the balance
            is intact. Stated explicitly, with the figure. */}
        <dl className={styles.ledger}>
          <div className={`${styles.ledgerRow} ${styles.ledgerTotal}`}>
            <dt>Your balance</dt>
            <dd>{formatCount(balance)}</dd>
          </div>
        </dl>

        {isApiError(error) ? (
          <p className={styles.reference}>
            <code>
              {error.status} {error.code}
            </code>
          </p>
        ) : null}
      </div>
    );
  }

  function Footer() {
    if (phase === "success") {
      return <Button onClick={onClose}>Done</Button>;
    }

    if (phase === "error") {
      const retryable = isApiError(error) && error.isRetryable;
      return (
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {/* Offered only when retrying could actually succeed. Too few
              coins will fail identically every time. */}
          {retryable ? <Button onClick={onRetry}>Try again</Button> : null}
        </>
      );
    }

    return (
      <>
        <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button onClick={onConfirm} isLoading={isSubmitting}>
          Confirm
        </Button>
      </>
    );
  }
}
