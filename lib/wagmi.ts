import { createConfig, http } from "wagmi";
import { injected, coinbaseWallet, walletConnect } from "wagmi/connectors";
import { baseSepolia } from "wagmi/chains";

const connectors = [
  injected(),
  walletConnect({
    projectId: "687caa63762941c4e57bd991b4537cfd",
    showQrModal: true
  }),
  coinbaseWallet({ appName: "MintOS" })
];

export const wagmiConfig = createConfig({
  chains: [baseSepolia],
  connectors,
  transports: { [baseSepolia.id]: http() },
  ssr: true
});
