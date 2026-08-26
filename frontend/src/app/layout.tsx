import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { AppHeader } from "@/components/layout/AppHeader";
import { CoinBalanceProvider } from "@/components/rewards/CoinBalanceProvider";
import { coinsForTransaction } from "@/lib/coins";
import { MOCK_TRANSACTIONS } from "@/lib/mock-transactions";
import "./globals.css";
import styles from "./layout.module.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Tally",
    template: "%s · Tally",
  },
  description:
    "Pay your credit card bills, earn coins, and understand where your money goes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f9fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1017" },
  ],
};

/**
 * Runs before first paint so the correct theme is applied without a flash
 * of the wrong palette. Resolving the theme here — rather than with a
 * `prefers-color-scheme` media query in CSS — lets the dark palette be
 * declared exactly once in tokens.css.
 */
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var stored = localStorage.getItem("tally-theme");
    var theme =
      stored === "light" || stored === "dark"
        ? stored
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    document.documentElement.dataset.theme = theme;
  } catch (e) {
    document.documentElement.dataset.theme = "light";
  }
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Temporary: the balance comes from /api/v1/rewards/balance once the
  // backend exists. Living in the layout means it stays visible on every
  // page, and the layout is not re-rendered on navigation.
  const coinBalance = MOCK_TRANSACTIONS.reduce(
    (total, transaction) => total + coinsForTransaction(transaction),
    0,
  );

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        {/* The balance lives above both the header and the pages, so a
            redemption on /rewards updates the figure in the header without
            either component knowing about the other. */}
        <CoinBalanceProvider initialBalance={coinBalance}>
          {/* Lets a keyboard user jump past the nav straight to content. */}
          <a href="#main" className={styles.skipLink}>
            Skip to content
          </a>

          <AppHeader />

          <main id="main" className={styles.main}>
            {children}
          </main>
        </CoinBalanceProvider>
      </body>
    </html>
  );
}
