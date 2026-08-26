"use client";

import { Badge } from "@/components/ui";
import type { BadgeTone } from "@/components/ui";
import { coinsForTransaction, RUPEES_PER_COIN } from "@/lib/coins";
import { formatDateTime, formatRupeesExact } from "@/lib/format";
import type { Transaction, TransactionStatus } from "@/types/transaction";
import styles from "./TransactionDetail.module.css";

const STATUS_TONE: Record<TransactionStatus, BadgeTone> = {
  SUCCESS: "success",
  PENDING: "pending",
  FAILED: "failed",
};

const STATUS_LABEL: Record<TransactionStatus, string> = {
  SUCCESS: "Success",
  PENDING: "Pending",
  FAILED: "Failed",
};

/** Explains *why* a transaction earned what it earned. */
const STATUS_NOTE: Record<TransactionStatus, string> = {
  SUCCESS: "Payment settled successfully.",
  PENDING: "Awaiting settlement. Coins are credited once it clears.",
  FAILED: "This payment did not go through and was not charged.",
};

export function TransactionDetail({ transaction }: { transaction: Transaction }) {
  const coins = coinsForTransaction(transaction);
  const isSettled = transaction.status === "SUCCESS";

  return (
    <div className={styles.root}>
      {/* The amount is the reason the user opened this, so it leads. */}
      <div className={styles.hero}>
        <p className={styles.amount}>{formatRupeesExact(transaction.amount)}</p>
        <p className={styles.merchant}>{transaction.merchant}</p>
        <Badge tone={STATUS_TONE[transaction.status]} withDot>
          {STATUS_LABEL[transaction.status]}
        </Badge>
      </div>

      <p className={styles.statusNote}>{STATUS_NOTE[transaction.status]}</p>

      <dl className={styles.grid}>
        <Row label="Date" value={formatDateTime(transaction.timestamp)} />
        <Row
          label="Category"
          value={
            <Badge tone="neutral" size="sm">
              {transaction.category}
            </Badge>
          }
        />
        <Row label="Payment method" value={transaction.paymentMethod} />
        <Row label="Currency" value={transaction.currency} />
        <Row
          label="Coins earned"
          value={
            isSettled ? (
              <span className={styles.coins}>+{coins}</span>
            ) : (
              <span className={styles.muted}>None</span>
            )
          }
          // Showing the rule inline saves the user working out why a
          // ₹912.62 payment earned 9 rather than 9.13.
          hint={
            isSettled
              ? `1 coin per ₹${RUPEES_PER_COIN}, rounded down`
              : undefined
          }
        />
        <Row
          label="Transaction ID"
          value={<code className={styles.mono}>{transaction.id}</code>}
        />
      </dl>
    </div>
  );
}

function Row({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
}) {
  return (
    // A description list is the correct element for label/value pairs, and
    // screen readers announce the pairing.
    <div className={styles.row}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>
        {value}
        {hint ? <span className={styles.hint}>{hint}</span> : null}
      </dd>
    </div>
  );
}
