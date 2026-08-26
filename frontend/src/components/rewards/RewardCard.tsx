"use client";

import { clsx } from "clsx";

import { Badge, Button } from "@/components/ui";
import { REWARD_KIND_LABEL, type Reward } from "@/lib/api/rewards";
import { formatCount, formatRupees } from "@/lib/format";
import { artKindFor, RewardArt } from "./RewardArt";
import styles from "./RewardCard.module.css";

export interface RewardCardProps {
  reward: Reward;
  balance: number;
  onRedeem: (reward: Reward) => void;
  /** Blocks every card while another redemption is in flight. */
  disabled?: boolean;
  /** True for the first row, whose images are on screen at load. */
  priority?: boolean;
}

export function RewardCard({
  reward,
  balance,
  onRedeem,
  disabled = false,
  priority = false,
}: RewardCardProps) {
  const canAfford = balance >= reward.costCoins;
  const shortfall = reward.costCoins - balance;
  const isRedeemable = canAfford && reward.isAvailable && !disabled;

  // How close the user is to affording it. Turns an unaffordable card from
  // a dead end into a target.
  const progress = Math.min(1, balance / reward.costCoins);

  return (
    <article
      className={clsx(styles.card, !reward.isAvailable && styles.withdrawn)}
    >
      <RewardArt
        kind={artKindFor(reward)}
        muted={!reward.isAvailable}
        priority={priority}
      />

      <div className={styles.body}>
      <div className={styles.head}>
        <Badge tone={reward.isAvailable ? "brand" : "neutral"} size="sm">
          {REWARD_KIND_LABEL[reward.kind]}
        </Badge>
        <span className={styles.value}>
          worth {formatRupees(reward.valueRupees)}
        </span>
      </div>

      <h3 className={styles.name}>{reward.name}</h3>
      <p className={styles.description}>{reward.description}</p>

      <div className={styles.cost}>
        <span className={styles.costValue}>
          {formatCount(reward.costCoins)}
        </span>
        <span className={styles.costLabel}>coins</span>
      </div>

      {/* Only shown when it is out of reach — a full bar on every affordable
          card would be noise. */}
      {!canAfford && reward.isAvailable ? (
        <div className={styles.progressWrap}>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-valuenow={Math.round(progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progress towards ${reward.name}`}
          >
            <div
              className={styles.progressFill}
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <p className={styles.shortfall}>
            {formatCount(shortfall)} coins to go
          </p>
        </div>
      ) : null}

      <div className={styles.action}>
        <Button
          fullWidth
          variant={isRedeemable ? "primary" : "secondary"}
          disabled={!isRedeemable}
          onClick={() => onRedeem(reward)}
        >
          {!reward.isAvailable
            ? "Out of stock"
            : canAfford
              ? "Redeem"
              : "Not enough coins"}
        </Button>
      </div>
      </div>
    </article>
  );
}
