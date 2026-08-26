"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { fetchBalance, type Balance } from "@/lib/api/rewards";

export const BALANCE_QUERY_KEY = ["rewards", "balance"] as const;

interface CoinBalanceContextValue {
  /** What to display now, including any optimistic deduction. */
  balance: number;
  ledger: Balance | undefined;
  isLoading: boolean;
  isPending: boolean;
  /**
   * Deducts immediately and returns a rollback function.
   *
   * The deduction is what makes redeeming feel instant. The rollback is
   * what makes it safe — if the server refuses, the caller restores the
   * previous figure and the user never sees a balance that does not match
   * their account.
   */
  applyOptimistic: (cost: number) => () => void;
  /** Replaces the cached balance with the server's authoritative figure. */
  commit: (balanceAfter: number) => void;
}

const CoinBalanceContext = createContext<CoinBalanceContextValue | null>(null);

export function CoinBalanceProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: BALANCE_QUERY_KEY,
    queryFn: ({ signal }) => fetchBalance(signal),
  });

  /**
   * The optimistic deduction is held separately from the cached balance
   * rather than written into it.
   *
   * Writing it into the cache would mean a background refetch landing
   * mid-flight could overwrite the deduction, and rolling back would then
   * restore a figure that was already stale. Keeping it as a delta means
   * the server value and the pending adjustment never fight.
   */
  const [pendingDeduction, setPendingDeduction] = useState(0);

  const serverBalance = data?.balance ?? 0;

  const applyOptimistic = useCallback((cost: number) => {
    setPendingDeduction(cost);
    return () => setPendingDeduction(0);
  }, []);

  const commit = useCallback(
    (balanceAfter: number) => {
      // The server's figure, not the locally computed one. If the two ever
      // disagree, the server is right and this is where they reconcile.
      queryClient.setQueryData<Balance>(BALANCE_QUERY_KEY, (previous) =>
        previous
          ? {
              ...previous,
              balance: balanceAfter,
              coinsSpent: previous.coinsEarned - balanceAfter,
              redemptionCount: previous.redemptionCount + 1,
            }
          : previous,
      );
      setPendingDeduction(0);
      // Re-fetch in the background so any field this optimistic patch got
      // subtly wrong is corrected without the user waiting.
      void queryClient.invalidateQueries({ queryKey: BALANCE_QUERY_KEY });
    },
    [queryClient],
  );

  const value = useMemo<CoinBalanceContextValue>(
    () => ({
      balance: serverBalance - pendingDeduction,
      ledger: data,
      isLoading,
      isPending: pendingDeduction > 0,
      applyOptimistic,
      commit,
    }),
    [serverBalance, pendingDeduction, data, isLoading, applyOptimistic, commit],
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
