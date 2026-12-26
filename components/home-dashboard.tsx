"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Flame, Plus, TrendingUp, Users, Wallet, Zap, BadgeCheck, Droplets, ArrowUp } from "lucide-react";
import { useAccount, useBalance, useReadContract } from "wagmi";
import { formatUnits } from "viem";
import { baseSepolia } from "wagmi/chains";
import { SiteHeader } from "@/components/site-header";
import { AdsterraSlot } from "@/components/adsterra-slot";
import { CreateTokenForm } from "@/components/create-token-form";
import { CurveTradePanel } from "@/components/curve-trade-panel";
import { TokenPriceChart } from "@/components/token-price-chart";
import { WalletButton } from "@/components/wallet-button";
import { MINTOS_ERC20_TRADE_ABI } from "@/lib/abis/mintos-curve-vault";
import { createSupabaseBrowserClient } from "@/lib/supabase";

type TokenRow = {
  id: string; token_address: string; vault_address: string | null; name: string; symbol: string;
  image_url: string | null; decimals: number; token_stats: {
    price_native: string | null; volume_24h_native: string; market_cap_native: string | null;
    graduation_progress: number; unique_traders_24h?: number;
  }[] | null;
};
type TradeRow = { tx_hash: string; side: "buy" | "sell"; amount_in_raw: string; token_amount_raw: string; occurred_at: string; trader_address: string };

function fmt(value: string | number | null | undefined, digits = 4) {
  if (value == null) return "—";
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: digits }) : "—";
}
function short(value: string) { return value.slice(0, 6) + "…" + value.slice(-4); }

function RocketArt() {
  return <svg className="pink-rocket-art" viewBox="0 0 520 330" role="img" aria-label="MintOS pink rocket launching among token coins">
    <defs>
      <linearGradient id="rocketBody" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff" /><stop offset=".48" stopColor="#ffd9e9"/><stop offset="1" stopColor="#e51d79"/></linearGradient>
      <linearGradient id="rocketFlame" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff9c8"/><stop offset=".55" stopColor="#ffb35c"/><stop offset="1" stopColor="#ff4b9b" stopOpacity="0"/></linearGradient>
      <filter id="rocketShadow"><feGaussianBlur stdDeviation="8"/></filter>
    </defs>
    <g opacity=".35" fill="#fff"><circle cx="430" cy="82" r="30"/><circle cx="454" cy="67" r="24"/><circle cx="480" cy="88" r="31"/><circle cx="85" cy="255" r="38"/><circle cx="117" cy="240" r="31"/><circle cx="145" cy="262" r="42"/></g>
    <g className="rocket-coins" fill="#e62b83" stroke="#ff9dc7" strokeWidth="4"><circle cx="105" cy="116" r="28"/><circle cx="390" cy="206" r="30"/><circle cx="302" cy="57" r="25"/><circle cx="473" cy="130" r="17"/></g>
    <g fill="#fff" fontSize="26" fontWeight="900" textAnchor="middle"><text x="105" y="125">M</text><text x="390" y="215">M</text><text x="302" y="66">M</text><text x="473" y="136" fontSize="18">M</text></g>
    <ellipse cx="285" cy="285" rx="75" ry="17" fill="#d81c70" opacity=".2" filter="url(#rocketShadow)"/>
    <g transform="translate(275 155) rotate(28)">
      <path d="M-42 48 L-70 100 Q-35 93 -18 65Z" fill="#bd145e"/><path d="M42 48 L70 100 Q35 93 18 65Z" fill="#bd145e"/>
      <path d="M-18 77 Q0 150 18 77 Q7 113 0 120 Q-8 111 -18 77Z" fill="url(#rocketFlame)"/>
      <path d="M-48 35 Q-52 -38 0 -105 Q52 -38 48 35 L24 78 L-24 78Z" fill="url(#rocketBody)" stroke="#d8277c" strokeWidth="3"/>
      <path d="M0 -105 Q43 -59 42 -20 L-42 -20Q-43 -59 0 -105Z" fill="#ef4d98" opacity=".45"/>
      <circle cy="5" r="24" fill="#bd145e" stroke="#fff" strokeWidth="5"/><circle cy="5" r="16" fill="#f05a9e"/><text y="14" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="900">M</text>
      <path d="M-23 60 L-34 89 L-12 72Z M23 60 L34 89 L12 72Z" fill="#f18ab7"/>
    </g>
  </svg>;
}

export function HomeDashboard({ factoryAddress }: { factoryAddress: string }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [selected, setSelected] = useState<TokenRow | null>(null);
  const [trades, setTrades] = useState<TradeRow[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [tradeLoading, setTradeLoading] = useState(false);
  const { address, chainId, isConnected } = useAccount();
  const walletBalance = useBalance({ address, chainId: baseSepolia.id, query: { enabled: Boolean(address && chainId === baseSepolia.id), refetchInterval: 15000 } });
  const selectedTokenBalance = useReadContract({ address: selected?.token_address as \`0x\${string}\` | undefined, abi: MINTOS_ERC20_TRADE_ABI, functionName: "balanceOf", args: [address!], chainId: baseSepolia.id, query: { enabled: Boolean(selected && address && chainId === baseSepolia.id), refetchInterval: 15000 } });

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const load = async () => {
      const { data } = await supabase.from("tokens")
        .select("id,token_address,vault_address,name,symbol,image_url,decimals,token_stats(price_native,volume_24h_native,market_cap_native,graduation_progress,unique_traders_24h)")
        .eq("chain_key", "base").eq("is_listed", true)
        .in("status", ["active", "graduating", "graduated"])
        .order("created_at", { ascending: false }).limit(12);
      if (!active) return;
      const rows = (data ?? []) as TokenRow[];
      setTokens(rows);
      setSelected(current => current ? rows.find(row => row.token_address === current.token_address) ?? rows[0] ?? null : rows[0] ?? null);
      setLoading(false);
    };
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    const channel = supabase.channel("mintos-home-dashboard")
      .on("postgres_changes", { event: "*", schema: "public", table: "tokens" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "token_stats" }, () => void load())
      .subscribe();
    return () => { active = false; window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [supabase]);

  useEffect(() => {
    if (!supabase || !selected) { setTrades([]); return; }
    let active = true;
    setTradeLoading(true);
    const load = async () => {
      const { data } = await supabase.from("trades")
        .select("tx_hash,side,amount_in_raw,token_amount_raw,occurred_at,trader_address")
        .eq("token_id", selected.id).order("occurred_at", { ascending: false }).limit(500);
      if (!active) return;
      setTrades((data ?? []) as TradeRow[]);
      setTradeLoading(false);
    };
    void load();
    const channel = supabase.channel("mintos-home-trades-" + selected.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "trades", filter: "token_id=eq." + selected.id }, () => void load())
      .subscribe();
    const timer = window.setInterval(() => void load(), 20000);
    return () => { active = false; window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [supabase, selected?.id]);

  const marketCap = tokens.reduce((sum, token) => sum + Number(token.token_stats?.[0]?.market_cap_native ?? 0), 0);
  const volume = tokens.reduce((sum, token) => sum + Number(token.token_stats?.[0]?.volume_24h_native ?? 0), 0);
  const traders = tokens.reduce((sum, token) => sum + Number(token.token_stats?.[0]?.unique_traders_24h ?? 0), 0);
  const latestTrade = trades[0];

  return <main className="site-shell pink-dashboard">
    <SiteHeader />
    <section className="pink-hero" id="discover">
      <div className="pink-hero-copy">
        <h1><span>Mint</span><b>OS</b></h1>
        <h2>Create · Trade · Earn</h2>
        <p>The next generation meme token platform<br className="desktop-break"/> on Base Sepolia 🚀</p>
        <a className="pink-cta" href="#market">Explore Market <ArrowRight size={17}/></a>
      </div>
      <RocketArt />
    </section>

    <AdsterraSlot />

    <section className="pink-metrics" aria-label="Market overview">
      <article><span className="pink-metric-icon"><TrendingUp/></span><div><strong>{fmt(marketCap, 5)} ETH</strong><small>Market Cap · indexed</small></div></article>
      <article><span className="pink-metric-icon"><BarChart3/></span><div><strong>{fmt(volume, 5)} ETH</strong><small>24h Volume · indexed</small></div></article>
      <article><span className="pink-metric-icon"><Users/></span><div><strong>{fmt(traders, 0)}</strong><small>24h Traders · indexed</small></div></article>
      <article><span className="pink-metric-icon"><Flame/></span><div><strong>{tokens.length}</strong><small>Listed Tokens</small></div></article>
    </section>

    <section className="pink-top-tokens" id="market">
      <div className="pink-section-heading"><h2><Flame size={21}/> Top Tokens</h2><Link href="/#market">View All <ArrowRight size={15}/></Link></div>
      <div className="pink-token-grid">
        {tokens.slice(0, 4).map(token => <button type="button" className={"pink-token-card" + (selected?.id === token.id ? " chosen" : "")} key={token.id} onClick={() => setSelected(token)}>
          <span className="pink-token-avatar" style={token.image_url ? { backgroundImage: "url(" + token.image_url + ")" } : undefined}>{token.image_url ? null : token.symbol.slice(0,1)}</span>
          <span className="pink-token-meta"><b>{token.symbol}</b><strong>{fmt(token.token_stats?.[0]?.price_native, 8)} ETH</strong><small>{Number(token.token_stats?.[0]?.graduation_progress ?? 0).toFixed(1)}% curve progress</small></span>
          <span className="pink-token-trade">Trade</span>
        </button>)}
        {!loading && tokens.length === 0 ? <div className="pink-empty">No indexed tokens yet. Create the first MintOS token on Base Sepolia.</div> : null}
        {loading ? <div className="pink-empty">Loading verified Base Sepolia tokens…</div> : null}
      </div>
    </section>

    <section className="pink-trading-layout" aria-label="Selected token trading dashboard">
      <div className="pink-chart-card">
        {selected ? <>
          <div className="pink-selected-token">
            <span className="pink-selected-avatar" style={selected.image_url ? { backgroundImage: "url(" + selected.image_url + ")" } : undefined}>{selected.image_url ? null : selected.symbol.slice(0,1)}</span>
            <div><strong>{selected.symbol} <BadgeCheck size={17}/></strong><small>${selected.symbol}</small></div>
            <span className="pink-chain-pill">🔗 Base Sepolia</span>
            <div className="pink-current-price"><strong>{fmt(selected.token_stats?.[0]?.price_native, 9)} ETH</strong><small>Live indexed price</small></div>
          </div>
          <TokenPriceChart trades={trades} decimals={selected.decimals} symbol={selected.symbol}/>
          <div className="pink-chart-stats">
            <span><Droplets/><small>Liquidity</small><b>{fmt(selected.token_stats?.[0]?.graduation_progress, 1)}% progress</b></span>
            <span><ArrowUp/><small>Buys / sells</small><b>{trades.filter(t=>t.side==="buy").length} / {trades.filter(t=>t.side==="sell").length}</b></span>
            <span><Users/><small>Holders</small><b>{fmt(selected.token_stats?.[0]?.unique_traders_24h, 0)} 24h traders</b></span>
          </div>
          {tradeLoading ? <p className="pink-data-note">Refreshing confirmed trades…</p> : null}
        </> : <div className="pink-empty pink-chart-empty">Select a token to view its on-chain chart and trading panel.</div>}
      </div>
      <div className="pink-trade-card">
        {selected ? <CurveTradePanel vaultAddress={selected.vault_address} tokenAddress={selected.token_address} tokenSymbol={selected.symbol} tokenDecimals={selected.decimals}/> : <div className="pink-empty">Trading panel becomes available when a token is indexed.</div>}
      </div>
    </section>

    <section className="pink-bottom-grid">
      <div className="pink-create-card" id="create">
        <div className="pink-bottom-heading"><span><Plus/></span><div><h2>Create Your Token</h2><p>Launch your own meme token in seconds!</p></div></div>
        <CreateTokenForm factoryAddress={factoryAddress}/>
      </div>
      <div className="pink-wallet-card" id="wallet">
        <div className="pink-bottom-heading"><span><Wallet/></span><h2>Your Wallet</h2></div>
        <div className="pink-wallet-connect"><WalletButton /></div>
        {isConnected && address ? <>
          <div className="pink-wallet-balance"><span className="pink-eth-mark">♦</span><div><small>ETH Balance</small><strong>{chainId === baseSepolia.id ? fmt(walletBalance.data?.formatted, 5) + " ETH" : "Switch to Base Sepolia"}</strong><small>Base Sepolia testnet</small></div></div>
          <div className="pink-wallet-balance"><span className="pink-mint-mark">M</span><div><small>Selected token balance</small><strong>{selected && selectedTokenBalance.data !== undefined ? fmt(formatUnits(selectedTokenBalance.data, selected.decimals), 5) + " " + selected.symbol : selected ? "Loading…" : "—"}</strong><small>{selected ? "Selected token · Base Sepolia" : "Choose a token"}</small></div></div>
        </> : <p className="pink-wallet-note">Connect your wallet using the button above to view your ETH balance and trade.</p>}
      </div>
    </section>

    <section className="pink-recent-card">
      <div className="pink-section-heading"><h2><Zap size={20}/> Recent Trades</h2>{selected ? <Link href={"/token/" + selected.token_address}>View All <ArrowRight size={15}/></Link> : null}</div>
      <div className="pink-trades-table">
        <div className="pink-trades-head"><span>Token</span><span>Type</span><span>Amount</span><span>Price</span><span>Time</span></div>
        {latestTrade && selected ? <div className="pink-trades-row">
          <span className="pink-trade-token"><i>{selected.symbol.slice(0,1)}</i>{selected.symbol}</span>
          <span className={latestTrade.side === "buy" ? "trade-buy" : "trade-sell"}>{latestTrade.side.toUpperCase()}</span>
          <span>{fmt(Number(latestTrade.amount_in_raw) / 1e18, 5)} ETH</span>
          <span>{fmt((Number(latestTrade.amount_in_raw) / 1e18) / (Number(latestTrade.token_amount_raw) / 10 ** selected.decimals), 10)} ETH</span>
          <span>{new Date(latestTrade.occurred_at).toLocaleTimeString()}</span>
        </div> : <div className="pink-empty pink-trades-empty">{selected ? "No confirmed trades indexed for this token yet." : "Choose a token to see its latest confirmed trades."}</div>}
      </div>
    </section>
    <footer className="pink-footer"><span>MintOS · Create · Trade · Earn</span><span>Base Sepolia testnet preview · Use test ETH only</span></footer>
  </main>;
}
