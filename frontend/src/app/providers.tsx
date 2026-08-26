"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { isApiError } from "@/lib/api/errors";

/**
 * Client-side providers, mounted once in the root layout.
 *
 * The QueryClient is created inside `useState` rather than at module
 * scope. A module-level client would be shared across every request on the
 * server, leaking one user's cached data into another's render.
 */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // The dataset is static between seeds, so re-fetching on every
            // window focus would be pure noise.
            refetchOnWindowFocus: false,

            // Filtering re-fires a request on each change; a minute of
            // freshness means going back to a previous filter is instant.
            staleTime: 60_000,

            retry: (failureCount, error) => {
              // A 404 or a 422 will fail identically however many times it
              // is retried — the request itself is the problem. Only retry
              // what could plausibly succeed on a second attempt.
              if (isApiError(error) && !error.isRetryable) return false;
              return failureCount < 2;
            },
          },
          mutations: {
            // Never retry a redemption. A retry after an ambiguous failure
            // risks spending the coins twice.
            retry: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
