import type { Metadata } from "next";

import { DashboardView } from "@/components/dashboard/DashboardView";

export const metadata: Metadata = {
  title: "Dashboard",
};

/**
 * The dashboard route.
 *
 * A server component that renders one client island. The data is fetched
 * by `DashboardView` rather than here, because every request depends on
 * filter state the user controls — server-rendering the first page would
 * only be thrown away on the first interaction.
 */
export default function DashboardPage() {
  return <DashboardView />;
}
