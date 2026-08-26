"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";

import { useCoinBalance } from "@/components/rewards/CoinBalanceProvider";
import { RedeemDialog, type RedeemPhase } from "@/components/rewards/RedeemDialog";
import { RewardCard } from "@/components/rewards/RewardCard";
import { Badge, Skeleton, StatCard } from "@/components/ui";
import {
  fetchRewards,
  redeemNonexistentReward,
  redeemReward,
  type RedeemResult,
  type Reward,
} from "@/lib/api/rewards";
import { formatCount } from "@/lib/format";
import styles from "./RewardsView.module.css";

export function RewardsView() {
  const queryClient = useQueryClient();
  const { balance, applyOptimistic, commit } = useCoinBalance();

  const rewards = useQuery({
    queryKey: ["rewards", "catalogue"],
    queryFn: ({ signal }) => fetchRewards(signal),
  });

  const [selected, setSelected] = useState<Reward | null>(null);
  const [phase, setPhase] = useState<RedeemPhase>("confirm");
  const [result, setResult] = useState<RedeemResult | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [forceFailure, setForceFailure] = useState(false);

  /**
   * Holds the rollback returned by `applyOptimistic`.
   *
   * A ref rather than state: it must be callable from inside the async
   * handler without triggering a render, and a stale closure over it could
   * undo the wrong redemption.
   */
  const rollbackRef = useRef<(() => void) | null>(null);

  const catalogue = rewards.data ?? [];
  const affordable = catalogue.filter(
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

    // Deduct at once so the header responds without waiting for the
    // network, keeping the rollback in hand in case the server refuses.
    const rollback = applyOptimistic(selected.costCoins);
    rollbackRef.current = rollback;

    // Disarm now, not on success. The control is labelled "next redeem
    // fails", so it has to be single-shot — disarming only on the happy
    // path left it armed after it fired, and every later attempt failed too.
    const shouldFail = forceFailure;
    setForceFailure(false);

    try {
      const redeemed = shouldFail
        ? // A real request for an id that does not exist — the server
          // answers 404 REWARD_NOT_FOUND. A genuine failure, so this
          // exercises the actual recovery path rather than a simulated one.
          await redeemNonexistentReward()
        : await redeemReward(selected.id);

      // Commit the server's figure, not the locally computed one. If the
      // two ever disagree, the server is right.
      commit(redeemed.balanceAfter);
      rollbackRef.current = null;

      setResult(redeemed);
      setPhase("success");

      // The catalogue itself can change — a reward may sell out.
      void queryClient.invalidateQueries({ queryKey: ["rewards", "catalogue"] });
    } catch (caught) {
      // The single most important line on this page: the optimistic
      // deduction is undone before anything else happens, so the balance
      // can never be left showing coins that were not spent.
      rollback();
      rollbackRef.current = null;

      setError(caught);
      setPhase("error");
    }
  }, [selected, forceFailure, applyOptimistic, commit, queryClient]);

  const close = useCallback(() => {
    // Defensive: if the dialog is dismissed with a request still pending,
    // undo the deduction rather than stranding it.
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
          <p className={styles.eyebrow}>Earn &amp; redeem</p>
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
            accent="coin"
            value={formatCount(balance)}
            note="Earned on settled payments, less redemptions"
            accessory={
              <Badge tone="coin" size="sm">
                Coins
              </Badge>
            }
          />
          <StatCard
            label="Rewards you can claim"
            isLoading={rewards.isPending}
            value={`${affordable} of ${catalogue.length}`}
            note="Based on your current balance"
          />
        </div>
      </section>

      <section aria-labelledby="catalogue-heading">
        <h2 id="catalogue-heading" className={styles.sectionTitle}>
          Catalogue
        </h2>

        {rewards.isPending ? (
          <ul className={styles.grid}>
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className={styles.gridItem}>
                <div className={styles.cardSkeleton}>
                  <Skeleton width="40%" />
                  <Skeleton width="80%" />
                  <Skeleton width="60%" />
                </div>
              </li>
            ))}
          </ul>
        ) : rewards.isError ? (
          <p className={styles.error} role="alert">
            Could not load the reward catalogue. Is the API running?
          </p>
        ) : (
          <ul className={styles.grid}>
            {catalogue.map((reward, index) => (
              <li key={reward.id} className={styles.gridItem}>
                <RewardCard
                  reward={reward}
                  balance={balance}
                  onRedeem={openConfirm}
                  disabled={phase === "submitting"}
                  // The grid is at most three across, so the first three
                  // are the row that is on screen when the page loads.
                  priority={index < 3}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Demo affordance, not product surface. See the note in submit(). */}
      <aside className={styles.simulator}>
        <div>
          <p className={styles.simulatorTitle}>Test the failure path</p>
          <p className={styles.simulatorNote}>
            Sends a reward id the server does not have, so the next
            redemption fails with a genuine 404 and you can watch the balance
            recover. Removed before submission.
          </p>
        </div>

        <button
          type="button"
          aria-pressed={forceFailure}
          className={styles.simulatorChip}
          onClick={() => setForceFailure((on) => !on)}
        >
          {forceFailure ? "Armed — next redeem fails" : "Arm failure"}
        </button>
      </aside>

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
