"use client";

import { clsx } from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/ui";
import { useCoinBalance } from "@/components/rewards/CoinBalanceProvider";
import { Logo } from "./Logo";

import styles from "./AppHeader.module.css";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/rewards", label: "Rewards" },
];

export function AppHeader() {
  const pathname = usePathname();
  // Read from context rather than props: the balance changes when a
  // redemption succeeds, and the header must reflect that immediately.
  const { balance, isPending } = useCoinBalance();

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="Tally, home">
          <Logo />
          <span className={styles.brandName}>Tally</span>
        </Link>

        <nav className={styles.nav} aria-label="Main">
          {NAV.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(styles.navLink, isActive && styles.navActive)}
                // Announces the current page without relying on colour.
                aria-current={isActive ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className={styles.right}>
          <CoinBalance balance={balance} isPending={isPending} />
          <ThemeToggle />
          <AccountChip />
        </div>
      </div>
    </header>
  );
}

function CoinBalance({
  balance,
  isPending,
}: {
  balance: number;
  isPending: boolean;
}) {
  return (
    // aria-live so a screen reader announces the new balance after a
    // redemption without the user having to go looking for it.
    <div
      className={clsx(styles.balance, isPending && styles.balancePending)}
      aria-live="polite"
    >
      <svg
        className={styles.coinIcon}
        viewBox="0 0 16 16"
        width="14"
        height="14"
        aria-hidden="true"
      >
        <circle cx="8" cy="8" r="6.25" fill="currentColor" opacity="0.28" />
        <circle
          cx="8"
          cy="8"
          r="6.25"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path
          d="M8 4.6v6.8M6.2 6.4h3.2a1.3 1.3 0 0 1 0 2.6H6.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
      <span className={styles.balanceValue}>
        {balance.toLocaleString("en-IN")}
      </span>
      <span className="srOnly">coins available</span>
    </div>
  );
}

/**
 * Flips `data-theme` on <html>, which is the single switch every token in
 * the system reads. The blocking script in layout.tsx has already set an
 * initial value before first paint, so there is no flash on load.
 */
function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // Reads the value the pre-paint script stamped. Runs after mount, since
  // the server has no notion of the user's theme.
  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    setTheme(current === "dark" ? "dark" : "light");
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem("tally-theme", next);
    } catch {
      // Private browsing can block writes. The toggle still works for
      // this session; it just will not be remembered.
    }
  }

  return (
    <button
      type="button"
      className={styles.themeToggle}
      onClick={toggle}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
    >
      {theme === "dark" ? (
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <circle cx="8" cy="8" r="3.2" fill="currentColor" />
          <path
            d="M8 1v1.6M8 13.4V15M15 8h-1.6M2.6 8H1M12.9 3.1l-1.1 1.1M4.2 11.8l-1.1 1.1M12.9 12.9l-1.1-1.1M4.2 4.2 3.1 3.1"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path
            d="M13.5 9.6A5.8 5.8 0 0 1 6.4 2.5a5.8 5.8 0 1 0 7.1 7.1Z"
            fill="currentColor"
          />
        </svg>
      )}
    </button>
  );
}

/**
 * The signed-in user.
 *
 * Authentication is out of scope, so this is the demo account the seed
 * script creates. It is presence rather than a control: an app without any
 * sense of who is using it reads as a demo, and the reward balance beside
 * it only means anything if it belongs to somebody.
 */
function AccountChip() {
  return (
    <div className={styles.account}>
      <Avatar name="Demo User" size="sm" />
      <span className={styles.accountName}>Demo</span>
    </div>
  );
}
