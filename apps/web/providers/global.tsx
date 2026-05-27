"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import React, { useState } from "react";
import { Toaster } from "~/components/ui/sonner";

import { trpc } from "~/trpc/client";
import { createTRPCHttpBatchClientClient } from "~/trpc/create-client";

/**
 * Default query cache policy. Previous setup was
 * `refetchOnMount: true + staleTime: Infinity` — that combo forced every
 * page mount to refetch (doubling SSR + client work) while never
 * refreshing on focus/interval. The new defaults trust SSR's data for
 * 30s, don't refetch on mount, and refresh on window focus so a user
 * coming back to a stale tab sees fresh numbers. Mutations are still
 * expected to call `utils.X.invalidate()` on success to bust their queries
 * immediately when the server has new data.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnMount: false,
      refetchOnWindowFocus: true,
      staleTime: 30_000,
    },
  },
});

export const GlobalProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [createTRPCHttpBatchClientClient()],
    }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <NextThemesProvider
        attribute="class"
        // Match the OS on first paint so users on system-dark don't see a
        // light-mode flash before next-themes resolves. The previous
        // `defaultTheme: "light"` made every fresh visit briefly bright
        // before flipping.
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <trpc.Provider queryClient={queryClient} client={trpcClient}>
          {children}
          <Toaster position="bottom-right" />
        </trpc.Provider>
      </NextThemesProvider>
    </QueryClientProvider>
  );
};
