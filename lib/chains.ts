export type ChainKey = "base" | "bnb" | "solana";
export type ChainConfig = {
  key: ChainKey;
  name: string;
  nativeCurrency: string;
  tokenDecimals: number;
  status: "testnet" | "planned";
  chainId?: number;
  explorerUrl: string;
};

export const CHAINS: Record<ChainKey, ChainConfig> = {
  base: { key: "base", name: "Base Sepolia", nativeCurrency: "ETH", tokenDecimals: 18, status: "testnet", chainId: 84532, explorerUrl: "https://sepolia.basescan.org" },
  bnb: { key: "bnb", name: "BNB Chain", nativeCurrency: "BNB", tokenDecimals: 18, status: "planned", chainId: 97, explorerUrl: "https://testnet.bscscan.com" },
  solana: { key: "solana", name: "Solana", nativeCurrency: "SOL", tokenDecimals: 9, status: "planned", explorerUrl: "https://explorer.solana.com/?cluster=devnet" }
};

export const TOKEN_SUPPLY_UNITS = 1_000_000_000n;
export const PLATFORM_TRADING_FEE_BPS = 100n;
