import type { Metadata } from "next";

import { DashboardView } from "@/components/dashboard/DashboardView";
import { MOCK_CATEGORIES, MOCK_TRANSACTIONS } from "@/lib/mock-transactions";

export const metadata: Metadata = {
  title: "Dashboard",
};

/**
 * The dashboard route.
 *
 * A server component. It reads the data and hands it to `DashboardView`,
 * which carries "use client" and owns all the interaction. Keeping the
 * route itself on the server means the data fetch moves here — to the API
 * — without restructuring anything.
 */
export default function DashboardPage() {
  return (
    <DashboardView
      transactions={MOCK_TRANSACTIONS}
      categories={MOCK_CATEGORIES}
    />
  );
}
