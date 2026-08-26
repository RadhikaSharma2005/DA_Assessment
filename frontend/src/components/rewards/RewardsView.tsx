"use client";

import { useCallback, useRef, useState } from "react";

import { useCoinBalance } from "@/components/rewards/CoinBalanceProvider";
import { RedeemDialog, type RedeemPhase } from "@/components/rewards/RedeemDialog";
import { RewardCard } from "@/components/rewards/RewardCard";
import { Badge, StatCard } from "@/components/ui";
import {
  redeemReward,
  setForcedFailure,
  type RedeemResult,
} from "@/lib/api/rewards";
import type { Reward } from "@/lib/rewards";
import styles from "./RewardsView.module.css";

export interface RewardsViewProps {
  rewards: Reward[];
}

export function RewardsView({ rewards }: RewardsViewProps) {
  const { balance, applyOptimistic, commit } = useCoinBalance();

  const [selected, setSelected] = useState<Reward | null>(null);
  const [phase, setPhase] = useState<RedeemPhase>("confirm");
  const [result, setResult] = useState<RedeemResult | null>(null);
  const [error, setError] = useState<unknown>(null);

  /**
   * Holds the rollback returned by `applyOptimistic`. A ref rather than
   * state because it must be callable from inside the async handler
   * without re-rendering, and because a stale closure over it would undo
   * the wrong redemption.
   */
  const rollbackRef = useRef<(() => void) | null>(null);

  const affordable = rewards.filter(
    (r) => r.isAvailable && balance >= r.costCoins,
  ).length;

  const openConfirm = useCallback((reward: Reward) => {
    setSelected(reward);
    setPhase("confirm");
    setResult(null);
    setError(null);
  }, []);

  const submit = useCallback(async () => {
    if (!selected) return;

    setPhase("submitting");
    setError(null);

    // Deduct immediately so the header balance responds at once, keeping
    // the rollback in hand in case the server refuses.
    const rollback = applyOptimistic(selected.costCoins);
    rollbackRef.current = rollback;

    try {
      // The balance passed is the pre-deduction figure — the server must
      // validate against what the user actually has, not what the UI has
      // optimistically shown.
      const redeemed = await redeemReward(selected.id, balance);

      // Commit the server's number rather than the locally computed one.
      // If they ever disagree, the server is right.
      commit(redeemed.balanceAfter);
      rollbackRef.current = null;

      setResult(redeemed);
      setPhase("success");
    } catch (caught) {
      // The single most important line on this page: the optimistic
      // deduction is undone before anything else happens, so the balance
      // can never be left showing coins that were not spent.
      rollback();
      rollbackRef.current = null;

      setError(caught);
      setPhase("error");
    }
  }, [selected, balance, applyOptimistic, commit]);

  const close = useCallback(() => {
    // Defensive: if the dialog is somehow dismissed with a redemption still
    // pending, undo the deduction rather than stranding it.
    rollbackRef.current?.();
    rollbackRef.current = null;

    setSelected(null);
    setResult(null);
    setError(null);
    setPhase("confirm");
  }, []);

  return (
    <div className={styles.root}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Rewards</h1>
          <p className={styles.subtitle}>
            Earn one coin for every ₹100 you spend, up to 50 coins per payment.
          </p>
        </div>
      </header>

      <section aria-labelledby="balance-heading">
        <h2 id="balance-heading" className="srOnly">
          Your balance
        </h2>

        <div className={styles.statGrid}>
          <StatCard
            label="Coin balance"
            value={balance.toLocaleString("en-IN")}
            note="Updates as payments settle"
            accessory={
              <Badge tone="coin" size="sm">
                Coins
              </Badge>
            }
          />
          <StatCard
            label="Rewards you can claim"
            value={`${affordable} of ${rewards.length}`}
            note="Based on your current balance"
          />
        </div>
      </section>

      <section aria-labelledby="catalogue-heading">
        <h2 id="catalogue-heading" className={styles.sectionTitle}>
          Catalogue
        </h2>

        <ul className={styles.grid}>
          {rewards.map((reward) => (
            <li key={reward.id} className={styles.gridItem}>
              <RewardCard
                reward={reward}
                balance={balance}
                onRedeem={openConfirm}
                disabled={phase === "submitting"}
              />
            </li>
          ))}
        </ul>
      </section>

      <FailureSimulator />

      <RedeemDialog
        reward={selected}
        phase={phase}
        balance={balance}
        result={result}
        error={error}
        onConfirm={submit}
        onRetry={submit}
        onClose={close}
      />
    </div>
  );
}

/**
 * Demo affordance, not a product feature.
 *
 * The brief asks that a failed redemption leave the balance correct. That
 * is only worth anything if it can be seen, so this arms the next redeem
 * attempt to fail. It has no counterpart against the real API and comes out
 * with the mock client.
 */
function FailureSimulator() {
  const [armed, setArmed] = useState<"network" | "insufficient" | null>(null);

  function arm(mode: "network" | "insufficient" | null) {
    setArmed(mode);
    setForcedFailure(mode);
  }

  return (
    <aside className={styles.simulator}>
      <div>
        <p className={styles.simulatorTitle}>Test the failure path</p>
        <p className={styles.simulatorNote}>
          Arms the next redemption to fail, so you can watch the balance
          recover. Demo only — this goes away with the mock API.
        </p>
      </div>

      <div className={styles.simulatorButtons}>
        <button
          type="button"
          aria-pressed={armed === "network"}
          className={styles.simulatorChip}
          onClick={() => arm(armed === "network" ? null : "network")}
        >
          503 Network
        </button>
        <button
          type="button"
          aria-pressed={armed === "insufficient"}
          className={styles.simulatorChip}
          onClick={() => arm(armed === "insufficient" ? null : "insufficient")}
        >
          422 Insufficient
        </button>
      </div>
    </aside>
  );
}
