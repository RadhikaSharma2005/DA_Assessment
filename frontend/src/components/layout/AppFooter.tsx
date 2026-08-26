import { Logo } from "./Logo";
import styles from "./AppFooter.module.css";

/**
 * The page's closing edge.
 *
 * Not decoration: without one, a scrolled page ends on whatever component
 * happened to be last and reads as truncated. A footer tells the reader
 * they have reached the bottom.
 *
 * A server component — nothing here changes.
 */
export function AppFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Logo size="sm" />
          <span className={styles.name}>Tally</span>
        </div>

        <p className={styles.note}>
          Coins accrue on settled payments at one coin per ₹100, capped at 50
          per payment. Redemptions cannot be reversed.
        </p>

        <p className={styles.meta}>
          Figures are computed from your transaction history and refresh as
          payments settle. Reward imagery from Unsplash.
        </p>
      </div>
    </footer>
  );
}
