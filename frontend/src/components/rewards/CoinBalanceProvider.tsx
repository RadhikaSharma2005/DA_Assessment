"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface CoinBalanceContextValue {
  /** What the UI should display right now, optimistic deduction included. */
  balance: number;
  /** True while a redemption is in flight. */
  isPending: boolean;
  /**
   * Deducts immediately and returns a rollback function.
   *
   * The optimistic deduction is what makes redeeming feel instant. The
   * rollback is what makes it *safe* — if the server rejects the redemption,
   * the caller restores the previous balance and the user never sees a
   * figure that does not match their account.
   */
  applyOptimistic: (cost: number) => () => void;
  /** Replaces the balance with the server's authoritative figure. */
  commit: (balanceAfter: number) => void;
}

const CoinBalanceContext = createContext<CoinBalanceContextValue | null>(null);

export function CoinBalanceProvider({
  initialBalance,
  children,
}: {
  initialBalance: number;
  children: ReactNode;
}) {
  const [balance, setBalance] = useState(initialBalance);
  const [isPending, setIsPending] = useState(false);

  const applyOptimistic = useCallback((cost: number) => {
    // Captured before the update so rollback restores the exact prior
    // value rather than adding the cost back — those differ if anything
    // else changed the balance in between.
    let previous = 0;

    setBalance((current) => {
      previous = current;
      return current - cost;
    });
    setIsPending(true);

    return () => {
      setBalance(previous);
      setIsPending(false);
    };
  }, []);

  const commit = useCallback((balanceAfter: number) => {
    // The server's figure, not the locally computed one. If the two ever
    // disagree the server is right, and this is where they reconcile.
    setBalance(balanceAfter);
    setIsPending(false);
  }, []);

  const value = useMemo(
    () => ({ balance, isPending, applyOptimistic, commit }),
    [balance, isPending, applyOptimistic, commit],
  );

  return (
    <CoinBalanceContext.Provider value={value}>
      {children}
    </CoinBalanceContext.Provider>
  );
}

export function useCoinBalance(): CoinBalanceContextValue {
  const context = useContext(CoinBalanceContext);
  if (!context) {
    // A clear failure at the point of misuse beats a confusing null later.
    throw new Error("useCoinBalance must be used inside a CoinBalanceProvider");
  }
  return context;
}
