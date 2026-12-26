"use client";

import { useMemo, useState } from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppProvider } from "@solana/connector/react";
import { getDefaultConfig } from "@solana/connector/headless";
import { wagmiConfig } from "@/lib/wagmi";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const solanaConfig = useMemo(
    () =>
      getDefaultConfig({
        appName: "MintOS",
        appUrl: "https://mintos-app.idhemzirah.workers.dev",
        autoConnect: true,
        enableMobile: false,
        walletConnect: {
          projectId: "687caa63762941c4e57bd991b4537cfd",
          defaultChain: "solana:mainnet",
        },
        wallets: {
          featured: ["Phantom", "Solflare", "Backpack", "Trust Wallet"],
        },
      }),
    [],
  );

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <AppProvider connectorConfig={solanaConfig}>{children}</AppProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
