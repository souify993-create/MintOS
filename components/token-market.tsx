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
  image_url: string | null;
  created_at: string;
  token_stats: { price_native: string | null; volume_24h_native: string; market_cap_native: string | null; graduation_progress: number }[] | null;
};

const PAGE_SIZE = 50;

function short(value?: string | null) {
  return value ? value.slice(0, 6) + "…" + value.slice(-4) : "—";
}

function price(value?: string | number | null, native = "ETH") {
  if (value == null) return "—";
  const amount = Number(value);
  return Number.isFinite(amount)
    ? amount.toLocaleString(undefined, {
        minimumFractionDigits: amount > 0 && amount < 0.000001 ? 9 : 0,
        maximumFractionDigits: 12,
      }) + " " + native
    : "—";
}

function eth(value?: string | number | null, native = "ETH") {
  if (value == null) return "—";
  const amount = Number(value);
  return Number.isFinite(amount) ? amount.toLocaleString(undefined, { maximumFractionDigits: 5 }) + " " + native : "—";
}

export function TokenMarket({ chainKey = "base", searchTerm = "", onSearchTermChange }: { chainKey?: "base" | "solana"; searchTerm?: string; onSearchTermChange: (value: string) => void }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [tokens, setTokens] = useState<TokenListing[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const search = searchTerm;

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const load = async () => {
      let query = supabase
        .from("tokens")
        .select("token_address,vault_address,creator_address,name,symbol,image_url,created_at,token_stats(price_native,volume_24h_native,market_cap_native,graduation_progress)")
        .eq("chain_key", chainKey)
        .eq("is_listed", true)
        .in("status", ["active", "graduating", "graduated"]);

      const term = search.trim().replace(/[,%()]/g, "");
      if (term) query = query.or(`name.ilike.%${term}%,symbol.ilike.%${term}%`);

      const { data, error: queryError } = await query
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      if (!active) return;
      if (queryError) {
        setError(queryError.message);
      } else {
        const rows = (data ?? []) as TokenListing[];
        setError(null);
        setHasMore(rows.length === PAGE_SIZE);
        if (offset === 0) setTokens(rows);
        else {
          setTokens((current) => {
            const known = new Set(current.map((token) => token.token_address));
            return [...current, ...rows.filter((token) => !known.has(token.token_address))];
          });
        }
      }
      setLoading(false);
      setLoadingMore(false);
    };

    void load();
    const interval = offset === 0 ? window.setInterval(() => void load(), 15_000) : null;
    const channel = offset === 0 ? supabase.channel("mintos-market-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "tokens" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "token_stats" }, () => void load())
      .subscribe() : null;
    return () => {
      active = false;
      if (interval) window.clearInterval(interval);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [supabase, search, offset, chainKey]);

  const changeSearch = (value: string) => {
    onSearchTermChange(value);
    setOffset(0);
    setTokens([]);
    setError(null);
    setHasMore(false);
    setLoading(Boolean(supabase));
  };

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      setLoadingMore(true);
      setOffset((current) => current + PAGE_SIZE);
    }
  };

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
          <input value={search} onChange={(event) => changeSearch(event.target.value)} placeholder="Search tokens" aria-label="Search tokens" />
        </label>
      </div>

      {!supabase ? (
        <div className="empty-market"><strong>Marketplace preview</strong><p>Connect the MintOS Supabase project to load indexed {chainKey === "base" ? "Base Sepolia" : "Solana"} launches.</p><a href="#create">Prepare your first launch →</a></div>
      ) : null}
      {supabase && loading && tokens.length === 0 ? (
        <div className="empty-market"><strong>Loading indexed launches…</strong><p>Reading verified token listings from the MintOS database.</p></div>
      ) : null}
      {supabase && !loading && error && tokens.length === 0 ? (
        <div className="empty-market"><strong>Could not load token listings.</strong><p>{error.slice(0, 180)}</p></div>
      ) : null}
      {supabase && !loading && !error && tokens.length === 0 ? (
        <div className="empty-market"><strong>{search.trim() ? "No matching tokens." : "The market is warming up."}</strong><p>{search.trim() ? "Try another name or ticker." : <>No indexed launches yet.<br />New MintOS launches appear here after creation.</>}</p>{!search.trim() ? <a href="#create">Prepare your first launch →</a> : null}</div>
      ) : null}
      {supabase && tokens.length > 0 ? (
        <div className="live-token-list">
          {tokens.map((token) => (
            <article className="live-token-row" key={token.token_address}>
              {chainKey === "base" ? (
                <Link className="live-token-identity live-token-detail-link" href={"/token/" + token.token_address}>
                  <span className="live-token-avatar" style={token.image_url ? { backgroundImage: "url(" + token.image_url + ")" } : undefined}>{token.image_url ? null : token.symbol.slice(0, 1) || "?"}</span>
                  <span><strong>{token.name}</strong><small>{token.symbol}</small></span>
                </Link>
              ) : (
                <a className="live-token-identity live-token-detail-link" href={"https://explorer.solana.com/address/" + token.token_address} target="_blank" rel="noreferrer">
                  <span className="live-token-avatar" style={token.image_url ? { backgroundImage: "url(" + token.image_url + ")" } : undefined}>{token.image_url ? null : token.symbol.slice(0, 1) || "?"}</span>
                  <span><strong>{token.name}</strong><small>{token.symbol}</small></span>
                </a>
              )}
              {chainKey === "base" ? <>
                <div className="live-token-address"><small>PRICE</small><strong>{price(token.token_stats?.[0]?.price_native)}</strong></div>
                <div className="live-token-address"><small>24H VOLUME</small><strong>{eth(token.token_stats?.[0]?.volume_24h_native)}</strong></div>
                <div className="live-token-address"><small>MARKET CAP</small><strong>{eth(token.token_stats?.[0]?.market_cap_native)}</strong></div>
                <div className="live-token-address"><small>PROGRESS</small><strong>{token.token_stats?.[0] ? Math.min(100, Math.max(0, Number(token.token_stats[0].graduation_progress) || 0)).toFixed(1) + "%" : "—"}</strong></div>
              </> : <>
                <div className="live-token-address"><small>CREATOR</small><strong>{short(token.creator_address)}</strong></div>
                <div className="live-token-address"><small>CREATED</small><strong>{new Date(token.created_at).toLocaleDateString()}</strong></div>
              </>}
              <a className="token-explorer-link" href={chainKey === "base" ? `https://sepolia.basescan.org/token/${token.token_address}` : `https://explorer.solana.com/address/${token.token_address}`} target="_blank" rel="noreferrer">{chainKey === "base" ? "BaseScan ↗" : "Solana Explorer ↗"}</a>
            </article>
          ))}
          <p className="market-data-note">Showing {tokens.length} {chainKey === "base" ? "Base Sepolia" : "Solana"} token listings. On-chain data remains authoritative.</p>
          {error ? <p className="market-data-note" role="status">Refresh failed. Showing the last successfully loaded listings.</p> : null}
          {hasMore ? <button className="primary-button" type="button" onClick={loadMore} disabled={loadingMore}>{loadingMore ? "Loading…" : "Load more tokens"}</button> : null}
        </div>
      ) : null}
    </>
  );
}
