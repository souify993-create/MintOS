import { createConfig, http } from "wagmi";
import { injected, coinbaseWallet } from "wagmi/connectors";
import { baseSepolia } from "wagmi/chains";

const connectors = [
  injected(),
  coinbaseWallet({ appName: "MintOS" })
];

export const wagmiConfig = createConfig({
  chains: [baseSepolia],
  connectors,
  transports: { [baseSepolia.id]: http() },
  ssr: true
});
