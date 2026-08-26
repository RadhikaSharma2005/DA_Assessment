import type { Metadata } from "next";

import { RewardsView } from "@/components/rewards/RewardsView";

export const metadata: Metadata = {
  title: "Rewards",
  description: "Redeem your coins against vouchers, cashback and subscriptions.",
};

/**
 * The rewards route.
 *
 * A server component rendering one client island. The catalogue and the
 * balance are fetched by `RewardsView` so they stay in step with a
 * redemption without a full page reload.
 */
export default function RewardsPage() {
  return <RewardsView />;
}
