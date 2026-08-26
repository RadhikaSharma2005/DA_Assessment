import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { AppFooter } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { CoinBalanceProvider } from "@/components/rewards/CoinBalanceProvider";
import { Providers } from "./providers";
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
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={styles.body}>
        <Providers>
          {/* The balance lives above both the header and the pages, so a
              redemption on /rewards updates the figure in the header
              without either component knowing about the other. It is
              fetched from /rewards/balance, never computed here. */}
          <CoinBalanceProvider>
            {/* Lets a keyboard user jump past the nav straight to content. */}
            <a href="#main" className={styles.skipLink}>
              Skip to content
            </a>

            <AppHeader />

            <main id="main" className={styles.main}>
              {children}
            </main>

            <AppFooter />
          </CoinBalanceProvider>
        </Providers>
      </body>
    </html>
  );
}
