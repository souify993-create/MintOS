"use client";

import { isAddress, zeroAddress, type Address } from "viem";
import { useReadContract } from "wagmi";
import { MINTOS_FACTORY_ABI, MINTOS_FACTORY_CHAIN_ID } from "@/lib/abis/mintos-factory";

const tokenMetadataAbi = [
  { type: "function", name: "name", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] },
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] }
] as const;

type TokenRowProps = { token: Address; factory: Address };

function TokenRow({ token, factory }: TokenRowProps) {
  const name = useReadContract({ address: token, abi: tokenMetadataAbi, functionName: "name", chainId: MINTOS_FACTORY_CHAIN_ID });
  const symbol = useReadContract({ address: token, abi: tokenMetadataAbi, functionName: "symbol", chainId: MINTOS_FACTORY_CHAIN_ID });
  const creator = useReadContract({ address: factory, abi: MINTOS_FACTORY_ABI, functionName: "creatorOf", args: [token], chainId: MINTOS_FACTORY_CHAIN_ID });
  const vault = useReadContract({ address: factory, abi: MINTOS_FACTORY_ABI, functionName: "curveVaultOf", args: [token], chainId: MINTOS_FACTORY_CHAIN_ID });

  const short = (value?: string) => value ? value.slice(0, 6) + "…" + value.slice(-4) : "—";
  return (
    <article className="live-token-row">
      <div className="live-token-identity">
        <span className="live-token-avatar">{symbol.data?.slice(0, 1) || "?"}</span>
        <span><strong>{name.data || (name.isLoading ? "Loading token…" : "Unknown token")}</strong><small>{symbol.data || "—"}</small></span>
      </div>
      <div className="live-token-address"><small>CREATOR</small><code>{short(creator.data)}</code></div>
      <div className="live-token-address"><small>CURVE VAULT</small><code>{short(vault.data)}</code></div>
      <a className="token-explorer-link" href={`https://sepolia.basescan.org/token/${token}`} target="_blank" rel="noreferrer">BaseScan ↗</a>
    </article>
  );
}

export function TokenMarket({ factoryAddress }: { factoryAddress?: string }) {
  const validFactory = factoryAddress && isAddress(factoryAddress) ? factoryAddress as Address : undefined;
  const launches = useReadContract({
    address: validFactory ?? zeroAddress,
    abi: MINTOS_FACTORY_ABI,
    functionName: "getTokens",
    args: [0n, 50n],
    chainId: MINTOS_FACTORY_CHAIN_ID,
    query: { enabled: Boolean(validFactory), refetchInterval: 15_000 }
  });

  if (!validFactory) {
    return <div className="empty-market"><strong>Marketplace preview</strong><p>The on-chain token registry will appear here after the Base Sepolia factory is deployed and verified.</p><a href="#create">Prepare your first launch →</a></div>;
  }
  if (launches.isLoading) return <div className="empty-market"><strong>Loading Base Sepolia launches…</strong><p>Reading the factory’s on-chain token registry.</p></div>;
  if (launches.isError) return <div className="empty-market"><strong>Could not load token launches.</strong><p>{launches.error.message.slice(0, 180)}</p></div>;

  const tokens = launches.data ?? [];
  if (tokens.length === 0) return <div className="empty-market"><strong>The market is warming up.</strong><p>No tokens have launched on MintOS yet.<br />Be among the first to bring an idea on-chain.</p><a href="#create">Create the first token →</a></div>;

  return <div className="live-token-list">
    {tokens.map((token) => <TokenRow key={token} token={token} factory={validFactory} />)}
    <p className="market-data-note">Showing the first {tokens.length} launches from the on-chain factory registry. Token ownership remains on-chain.</p>
  </div>;
}
