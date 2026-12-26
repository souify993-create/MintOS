"use client";

import { useEffect, useMemo, useState } from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppProvider } from "@solana/connector/react";
import { getDefaultConfig } from "@solana/connector/headless";
import { createSolanaClient, getInfuraRpcUrls } from "@metamask/connect-solana";
import { wagmiConfig } from "@/lib/wagmi";

const INFURA_API_KEY = "5cd36f697d3b42dc957a4549ebfd9fc0";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [solanaReady, setSolanaReady] = useState(false);
  const solanaConfig = useMemo(
    () =>
      getDefaultConfig({
        appName: "MintOS",
        appUrl: "https://mintos-app.idhemzirah.workers.dev",
        autoConnect: false,
        enableMobile: true,
        walletConnect: true,
        wallets: {
          featured: ["MetaMask", "Trust Wallet", "Phantom", "Solflare", "Backpack"],
        },
      }),
    [],
  );

  useEffect(() => {
    let active = true;
    void createSolanaClient({
      dapp: {
        name: "MintOS",
        url: window.location.origin,
      },
      api: {
        supportedNetworks: getInfuraRpcUrls({
          infuraApiKey: INFURA_API_KEY,
          networks: ["mainnet"],
        }),
      },
    })
      .catch((error: unknown) => {
        console.error("MetaMask Connect Solana initialization failed:", error);
      })
      .finally(() => {
        if (active) setSolanaReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        {solanaReady ? <AppProvider connectorConfig={solanaConfig}>{children}</AppProvider> : children}
      </QueryClientProvider>
    </WagmiProvider>
  );
}
