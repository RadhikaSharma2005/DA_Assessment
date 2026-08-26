import type { Metadata } from "next";

import { RewardsView } from "@/components/rewards/RewardsView";
import { REWARD_CATALOGUE } from "@/lib/rewards";

export const metadata: Metadata = {
  title: "Rewards",
  description: "Redeem your coins against vouchers, cashback and subscriptions.",
};

/**
 * The rewards route.
 *
 * A server component. The catalogue is read here and handed down;
 * `RewardsView` owns the redemption interaction. When the backend lands,
 * this becomes an awaited fetch of /api/v1/rewards and nothing below
 * changes.
 */
export default function RewardsPage() {
  return <RewardsView rewards={REWARD_CATALOGUE} />;
}
