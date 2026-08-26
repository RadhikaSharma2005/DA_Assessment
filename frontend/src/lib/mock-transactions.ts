import type { Transaction, TransactionStatus } from "@/types/transaction";

/**
 * Stand-in dataset until the API is wired up.
 *
 * Generated rather than hand-written so the charts have enough spread to
 * be meaningful — 10,000 transactions across six months, matching the
 * size of the dataset the API will serve.
 *
 * DETERMINISTIC ON PURPOSE. A seeded generator is used instead of
 * `Math.random()` because this module is evaluated on the server during
 * prerender and again in the browser during hydration. Random values would
 * differ between the two runs and React would report a hydration mismatch.
 *
 * Delete this file once /api/v1/transactions is live.
 */

/**
 * Small deterministic pseudo-random generator (a linear congruential
 * generator, the constants are Numerical Recipes'). Same seed, same
 * sequence, every time and on every machine.
 */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

interface MerchantSpec {
  name: string;
  category: string;
  /** Typical spend range in rupees. */
  min: number;
  max: number;
  /** Relative frequency. Higher means it appears more often. */
  weight: number;
}

const MERCHANTS: MerchantSpec[] = [
  { name: "Swiggy", category: "Food & Drink", min: 180, max: 1400, weight: 10 },
  { name: "Zomato", category: "Food & Drink", min: 200, max: 1600, weight: 8 },
  { name: "Blue Tokai Coffee Roasters", category: "Food & Drink", min: 240, max: 900, weight: 5 },
  { name: "Third Wave Coffee", category: "Food & Drink", min: 180, max: 700, weight: 4 },

  { name: "Amazon India", category: "Shopping", min: 400, max: 24000, weight: 9 },
  { name: "Flipkart", category: "Shopping", min: 350, max: 18000, weight: 6 },
  { name: "Croma Electronics", category: "Shopping", min: 1200, max: 42000, weight: 3 },
  { name: "Myntra", category: "Shopping", min: 600, max: 7000, weight: 5 },

  { name: "Big Basket", category: "Groceries", min: 800, max: 4800, weight: 8 },
  { name: "Zepto", category: "Groceries", min: 150, max: 1800, weight: 7 },
  { name: "Nature's Basket", category: "Groceries", min: 500, max: 3200, weight: 3 },

  { name: "Indian Oil", category: "Fuel", min: 1000, max: 5000, weight: 6 },
  { name: "HP Petrol Pump", category: "Fuel", min: 900, max: 4500, weight: 4 },

  { name: "BESCOM Electricity", category: "Utilities", min: 900, max: 4200, weight: 4 },
  { name: "Airtel Postpaid", category: "Utilities", min: 499, max: 1499, weight: 4 },
  { name: "ACT Fibernet", category: "Utilities", min: 800, max: 2200, weight: 3 },

  { name: "Uber", category: "Transport", min: 90, max: 900, weight: 9 },
  { name: "Ola Cabs", category: "Transport", min: 80, max: 800, weight: 5 },
  { name: "IRCTC", category: "Transport", min: 400, max: 3600, weight: 2 },

  { name: "Cult.fit", category: "Health", min: 500, max: 3000, weight: 4 },
  { name: "Apollo Pharmacy", category: "Health", min: 200, max: 2600, weight: 5 },
  { name: "Practo", category: "Health", min: 400, max: 1800, weight: 2 },

  { name: "BookMyShow", category: "Entertainment", min: 250, max: 1800, weight: 5 },
  { name: "Netflix", category: "Entertainment", min: 199, max: 799, weight: 4 },
  { name: "Spotify", category: "Entertainment", min: 119, max: 199, weight: 3 },
];

/** Weighted pick, so common merchants recur the way real spending does. */
const WEIGHTED_POOL: MerchantSpec[] = MERCHANTS.flatMap((merchant) =>
  Array.from({ length: merchant.weight }, () => merchant),
);

/**
 * Most payments succeed. A realistic minority do not, which is what makes
 * the status filter and the "not all spend counts" rule worth testing.
 */
function pickStatus(roll: number): TransactionStatus {
  if (roll < 0.88) return "SUCCESS";
  if (roll < 0.95) return "PENDING";
  return "FAILED";
}

function generate(count: number): Transaction[] {
  const random = createRandom(20260826);
  const transactions: Transaction[] = [];

  // Six months back from a fixed date. Fixed rather than `new Date()` so
  // the data does not shift between server render and hydration.
  const endMs = Date.UTC(2025, 9, 3, 21, 3, 27); // 2025-10-03
  const startMs = Date.UTC(2025, 3, 1, 0, 0, 0); // 2025-04-01
  const span = endMs - startMs;

  for (let i = 0; i < count; i += 1) {
    const merchant = WEIGHTED_POOL[Math.floor(random() * WEIGHTED_POOL.length)];

    // Squaring the roll biases timestamps towards the recent end, so the
    // monthly trend has a shape rather than being flat noise.
    const skew = 1 - random() ** 2;
    const timestamp = new Date(startMs + skew * span);

    const amount = merchant.min + random() * (merchant.max - merchant.min);

    transactions.push({
      id: `TXN2025${String(i).padStart(6, "0")}`,
      timestamp: timestamp.toISOString().replace(/\.\d{3}Z$/, "Z"),
      merchant: merchant.name,
      category: merchant.category,
      // Two decimals, matching the source dataset.
      amount: Math.round(amount * 100) / 100,
      currency: "INR",
      status: pickStatus(random()),
      paymentMethod: "Credit Card",
    });
  }

  // Newest first, which is the default the table opens on.
  return transactions.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

// Matches the size of the real seed dataset, so the dashboard is
// exercised at production scale rather than at a comfortable sample.
export const MOCK_TRANSACTIONS: Transaction[] = generate(10_000);

/** Every category present, sorted, for filter dropdowns. */
export const MOCK_CATEGORIES: string[] = [
  ...new Set(MERCHANTS.map((m) => m.category)),
].sort();
