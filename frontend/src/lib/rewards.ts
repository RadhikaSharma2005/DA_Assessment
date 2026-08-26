/**
 * The reward catalogue.
 *
 * Defined here for now; it moves behind /api/v1/rewards, which is the
 * authority once the backend exists. The shape below matches what that
 * endpoint returns, so swapping the source is a change of transport.
 *
 * Costs are set so that a typical balance affords some but not all of the
 * catalogue — an aspirational tier is what gives the coin balance a point.
 */

export type RewardKind = "voucher" | "cashback" | "subscription";

export interface Reward {
  id: string;
  name: string;
  /** One line. Shown under the name on the card. */
  description: string;
  kind: RewardKind;
  costCoins: number;
  /** Rupee value, for the "what is this worth" line. */
  valueRupees: number;
  /** A withdrawn reward stays visible but cannot be redeemed. */
  isAvailable: boolean;
}

export const REWARD_CATALOGUE: Reward[] = [
  {
    id: "rw_coffee_100",
    name: "₹100 café credit",
    description: "Redeemable at Blue Tokai and Third Wave.",
    kind: "voucher",
    costCoins: 400,
    valueRupees: 100,
    isAvailable: true,
  },
  {
    id: "rw_food_250",
    name: "₹250 food voucher",
    description: "Works on Swiggy and Zomato orders.",
    kind: "voucher",
    costCoins: 950,
    valueRupees: 250,
    isAvailable: true,
  },
  {
    id: "rw_stream_month",
    name: "One month of streaming",
    description: "Netflix or Spotify, your pick at checkout.",
    kind: "subscription",
    costCoins: 1800,
    valueRupees: 499,
    isAvailable: true,
  },
  {
    id: "rw_cashback_500",
    name: "₹500 statement cashback",
    description: "Credited against your next card statement.",
    kind: "cashback",
    costCoins: 3500,
    valueRupees: 500,
    isAvailable: true,
  },
  {
    id: "rw_shopping_1000",
    name: "₹1,000 shopping voucher",
    description: "Amazon, Flipkart or Myntra.",
    kind: "voucher",
    costCoins: 6800,
    valueRupees: 1000,
    isAvailable: true,
  },
  {
    id: "rw_travel_2000",
    name: "₹2,000 travel credit",
    description: "Flights and hotels. Currently out of stock.",
    kind: "voucher",
    costCoins: 13000,
    valueRupees: 2000,
    // Present but withdrawn, so the 409 path has something to point at.
    isAvailable: false,
  },
];

export const REWARD_KIND_LABEL: Record<RewardKind, string> = {
  voucher: "Voucher",
  cashback: "Cashback",
  subscription: "Subscription",
};
