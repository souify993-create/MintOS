"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase";

type TokenListing = {
  token_address: string;
  vault_address: string | null;
  creator_address: string;
  name: string;
  symbol: string;
  created_at: string;
};

function short(value?: string | null) {
  return value ? value.slice(0, 6) + "…" + value.slice(-4) : "—";
}

export function TokenMarket() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [tokens, setTokens] = useState<TokenListing[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const load = async () => {
      const { data, error: queryError } = await supabase
        .from("tokens")
        .select("token_address,vault_address,creator_address,name,symbol,created_at")
        .eq("chain_key", "base")
        .eq("is_listed", true)
        .in("status", ["active", "graduating", "graduated"])
        .order("created_at", { ascending: false })
        .limit(50);

      if (!active) return;
      if (queryError) {
        setError(queryError.message);
      } else {
        setError(null);
        setTokens((data ?? []) as TokenListing[]);
      }
      setLoading(false);
    };

    void load();
    const interval = window.setInterval(() => void load(), 15_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [supabase]);

  const visibleTokens = tokens.filter((token) =>
    `${token.name} ${token.symbol}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <>
      <div className="market-toolbar">
        <div className="market-tabs">
          <button className="filter-tab selected" type="button">New</button>
          <button className="filter-tab" type="button" disabled title="Trending becomes available when on-chain trade data is indexed">Trending</button>
          <button className="filter-tab" type="button" disabled title="Graduation progress becomes available when bonding-curve trading is live">Graduating</button>
        </div>
        <label className="search-field">
          <Search size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tokens" aria-label="Search tokens" />
        </label>
      </div>

      {!supabase ? (
        <div className="empty-market"><strong>Marketplace preview</strong><p>Connect the MintOS Supabase project to load indexed Base Sepolia launches.</p><a href="#create">Prepare your first launch →</a></div>
      ) : null}
      {supabase && loading ? (
        <div className="empty-market"><strong>Loading indexed launches…</strong><p>Reading verified token listings from the MintOS database.</p></div>
      ) : null}
      {supabase && !loading && error ? (
        <div className="empty-market"><strong>Could not load token listings.</strong><p>{error.slice(0, 180)}</p></div>
      ) : null}
      {supabase && !loading && !error && tokens.length === 0 ? (
        <div className="empty-market"><strong>The market is warming up.</strong><p>No indexed Base launches yet.<br />New factory launches appear here after the indexer confirms them.</p><a href="#create">Prepare your first launch →</a></div>
      ) : null}
      {supabase && !loading && !error && tokens.length > 0 && visibleTokens.length === 0 ? (
        <div className="empty-market"><strong>No matching tokens.</strong><p>Try another name or ticker.</p></div>
      ) : null}
      {supabase && !loading && !error && visibleTokens.length > 0 ? (
        <div className="live-token-list">
          {visibleTokens.map((token) => (
            <article className="live-token-row" key={token.token_address}>
              <Link className="live-token-identity live-token-detail-link" href={"/token/" + token.token_address}>
                <span className="live-token-avatar">{token.symbol.slice(0, 1) || "?"}</span>
                <span><strong>{token.name}</strong><small>{token.symbol}</small></span>
              </Link>
              <div className="live-token-address"><small>CREATOR</small><code>{short(token.creator_address)}</code></div>
              <div className="live-token-address"><small>CURVE VAULT</small><code>{short(token.vault_address)}</code></div>
              <a className="token-explorer-link" href={`https://sepolia.basescan.org/token/${token.token_address}`} target="_blank" rel="noreferrer">BaseScan ↗</a>
            </article>
          ))}
          <p className="market-data-note">Showing {visibleTokens.length} of {tokens.length} indexed Base Sepolia launches. On-chain data remains authoritative.</p>
        </div>
      ) : null}
    </>
  );
}
