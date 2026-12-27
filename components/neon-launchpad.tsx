"use client";
import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowDownUp, ArrowLeftRight, ChartNoAxesCombined, ChevronDown, Compass, Flame, Plus, Search, Settings2, Sparkles, WalletCards, Zap } from "lucide-react";
import { useAccount, useBalance } from "wagmi";
import { BrandLogo } from "@/components/brand-logo";
import { WalletButton } from "@/components/wallet-button";
import { SolanaWalletButton } from "@/components/solana-wallet-button";
import { SolanaCreateTokenForm } from "@/components/solana-create-token-form";
import { CreateTokenForm } from "@/components/create-token-form";
import { TokenMarket } from "@/components/token-market";
import { createSupabaseBrowserClient } from "@/lib/supabase";

type Tab = "curves" | "deploy" | "swap" | "dashboard" | "settings";
const navigation: { id: Tab; label: string; icon: typeof Compass }[] = [
  { id: "curves", label: "Explore", icon: Compass },
  { id: "deploy", label: "Create token", icon: Plus },
  { id: "swap", label: "Trade", icon: ArrowLeftRight },
  { id: "dashboard", label: "Portfolio", icon: WalletCards },
  { id: "settings", label: "Settings", icon: Settings2 },
];

export function NeonLaunchpad() {
  const [tab, setTab] = useState<Tab>("curves");
  const [network, setNetwork] = useState<"base" | "solana">("base");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [marketSearch, setMarketSearch] = useState("");
  const { address, isConnected } = useAccount();
  const balance = useBalance({ address, query: { enabled: Boolean(address), refetchInterval: 15000 } });
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [created, setCreated] = useState<{name:string;symbol:string;token_address:string;status:string}[]>([]);
  const [historyCount, setHistoryCount] = useState(0);

  useEffect(() => {
    if (!supabase || !address) { setCreated([]); setHistoryCount(0); return; }
    let active = true;
    const load = async () => {
      const [tokens, trades] = await Promise.all([
        supabase.from("tokens").select("name,symbol,token_address,status").eq("creator_address", address.toLowerCase()).eq("chain_key", "base").order("created_at", { ascending: false }).limit(10),
        supabase.from("trades").select("id", { count: "exact", head: true }).eq("trader_address", address.toLowerCase())
      ]);
      if (!active) return;
      setCreated((tokens.data ?? []) as {name:string;symbol:string;token_address:string;status:string}[]);
      setHistoryCount(trades.count ?? 0);
    };
    void load();
    const timer = window.setInterval(() => void load(), 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [supabase, address]);

  const changeTab = (next: Tab) => { setTab(next); setMobileMenu(false); };
  const wallet = network === "base" ? <WalletButton /> : <SolanaWalletButton />;

  return <main className="terminal-app">
    <aside className="terminal-sidebar">
      <div className="terminal-brand"><BrandLogo /><span className="terminal-brand-caption">ONCHAIN MARKET</span></div>
      <div className="terminal-side-label">WORKSPACE</div>
      <nav className="terminal-nav" aria-label="Main navigation">
        {navigation.map(({ id, label, icon: Icon }) => <button type="button" key={id} className={tab === id ? "active" : ""} onClick={() => changeTab(id)}><Icon size={17} strokeWidth={1.8}/><span>{label}</span>{id === "deploy" ? <kbd>+</kbd> : null}</button>)}
      </nav>
      <div className="terminal-sidebar-bottom"><div className="terminal-network-card"><span className="terminal-side-label">ACTIVE NETWORK</span><button type="button" className="terminal-network-select" onClick={() => setNetwork(network === "base" ? "solana" : "base")}><i className={network === "base" ? "network-dot base-dot" : "network-dot sol-dot"}/><span><b>{network === "base" ? "Base Sepolia" : "Solana Mainnet"}</b><small>{network === "base" ? "EVM · Testnet" : "SPL · Mainnet"}</small></span><ChevronDown size={15}/></button></div><div className="terminal-sidebar-foot"><span className="terminal-online-dot"/> All systems operational</div></div>
    </aside>
    <div className="terminal-main">
      <header className="terminal-topbar"><div className="terminal-breadcrumb"><span>MintOS</span><b>/</b><strong>{navigation.find((item) => item.id === tab)?.label}</strong></div><label className="terminal-global-search"><Search size={15}/><input value={marketSearch} onChange={(event) => setMarketSearch(event.target.value)} placeholder="Search tokens, symbols, addresses"/><kbd>⌘ K</kbd></label><div className="terminal-top-actions"><span className="terminal-network-pill"><i className={network === "base" ? "network-dot base-dot" : "network-dot sol-dot"}/>{network === "base" ? "BASE SEPOLIA" : "SOLANA"}</span>{wallet}</div><button className="terminal-mobile-menu" type="button" aria-label="Toggle navigation" onClick={() => setMobileMenu(!mobileMenu)}><Activity size={19}/></button></header>
      {mobileMenu && <nav className="terminal-mobile-panel">{navigation.map(({id,label,icon:Icon}) => <button type="button" key={id} onClick={() => changeTab(id)}><Icon size={16}/>{label}</button>)}</nav>}
      <div className="terminal-content">
        {tab === "curves" && <>
          <div className="terminal-page-heading"><div><div className="terminal-eyebrow"><span className="terminal-live-dot"/> MINTOS MARKETPLACE <span className="terminal-eyebrow-divider">/</span> {network === "base" ? "BASE SEPOLIA" : "SOLANA MAINNET"}</div><h1>Discover tokens</h1><p>Explore new launches, follow the market and find your next onchain opportunity.</p></div><button type="button" className="terminal-primary-button" onClick={() => changeTab("deploy")}><Plus size={16}/> Create token</button></div>
          <div className="terminal-market-stats"><article><span><Activity size={14}/> MARKET STATUS</span><strong><i className="terminal-online-dot"/> Live index</strong><small>Auto refresh enabled</small></article><article><span><Flame size={14}/> NEW LAUNCHES</span><strong>Recently listed</strong><small>Latest indexed tokens first</small></article><article><span><ChartNoAxesCombined size={14}/> NETWORK</span><strong>{network === "base" ? "Base Sepolia" : "Solana Mainnet"}</strong><small>{network === "base" ? "Chain ID 84532" : "SPL Token Program"}</small></article><article><span><WalletCards size={14}/> YOUR WALLET</span><strong>{isConnected && address ? address.slice(0,5)+"…"+address.slice(-4) : "Not connected"}</strong><small>{network === "base" ? (balance.data ? Number(balance.data.formatted).toFixed(4)+" ETH" : "Connect to view balance") : "Connect Solana wallet"}</small></article></div>
          <section className="terminal-panel terminal-market-panel"><div className="terminal-panel-heading"><div><span className="terminal-panel-kicker">MARKET OVERVIEW</span><h2>Token listings</h2></div><div className="terminal-panel-meta"><span className="terminal-live-dot"/> LIVE DATA <span className="terminal-panel-divider"/> SORTED BY NEWEST</div></div><TokenMarket chainKey={network} searchTerm={marketSearch}/></section>
          <div className="terminal-disclaimer"><Zap size={14}/> Market data is indexed from MintOS launches. On-chain values remain authoritative.</div>
        </>}
        {tab === "deploy" && <>
          <div className="terminal-page-heading"><div><div className="terminal-eyebrow">TOKEN FACTORY <span className="terminal-eyebrow-divider">/</span> {network === "base" ? "ERC-20" : "SPL TOKEN"}</div><h1>Create a token</h1><p>Launch a fixed-supply asset and make it visible in the MintOS marketplace.</p></div><span className="terminal-step-tag">01 <b>/</b> 01</span></div>
          <div className="terminal-create-layout"><section className="terminal-panel terminal-create-panel"><div className="terminal-panel-heading"><div><span className="terminal-panel-kicker">TOKEN DEPLOYMENT</span><h2>Configure your launch</h2></div><span className="terminal-status-tag">READY</span></div>{network === "base" ? <><div className="terminal-supply-strip"><span>FIXED TOTAL SUPPLY</span><strong>1,000,000,000</strong><small>18 DECIMALS</small></div><CreateTokenForm factoryAddress={process.env.NEXT_PUBLIC_MINTOS_FACTORY_ADDRESS ?? "0x2f7ff87e87cf0ce49c7e629474060bef79996290"}/></> : <SolanaCreateTokenForm/>}</section><aside className="terminal-info-panel"><div className="terminal-info-icon"><Sparkles size={19}/></div><h3>Fair launch by design</h3><p>Every MintOS launch follows a fixed supply model. No creator allocation and no presale.</p><div className="terminal-info-row"><span>Creation fee</span><b>Free on MintOS</b></div><div className="terminal-info-row"><span>Token supply</span><b>1 billion</b></div><div className="terminal-info-row"><span>Network fee</span><b>Paid by creator</b></div><div className="terminal-info-note">Base currently uses the Sepolia testnet. Solana token creation is live on mainnet; bonding-curve trading is not enabled there yet.</div></aside></div>
        </>}
        {tab === "swap" && <>
          <div className="terminal-page-heading"><div><div className="terminal-eyebrow">ONCHAIN EXECUTION <span className="terminal-eyebrow-divider">/</span> BONDING CURVE</div><h1>Trade tokens</h1><p>Open a listed Base token to view its live quote, chart and buy/sell panel.</p></div></div>
          <section className="terminal-panel terminal-trade-empty"><div className="terminal-trade-symbol"><ArrowDownUp size={25}/></div><div><h2>Select a token to trade</h2><p>MintOS Base launches use their on-chain curve vault for quotes and swaps. Choose a token from the marketplace to continue.</p><button type="button" className="terminal-primary-button" onClick={() => changeTab("curves")}>Browse token market <ArrowLeftRight size={15}/></button></div></section>
          {network === "solana" ? <div className="terminal-disclaimer">Solana SPL tokens are transferable, but MintOS bonding-curve buy/sell is not enabled on Solana yet.</div> : null}
        </>}
        {tab === "dashboard" && <>
          <div className="terminal-page-heading"><div><div className="terminal-eyebrow">ACCOUNT OVERVIEW</div><h1>Your portfolio</h1><p>Wallet connection, token launches and indexed trading activity.</p></div></div>
          <div className="terminal-market-stats"><article><span><WalletCards size={14}/> WALLET BALANCE</span><strong>{network === "base" ? (balance.data ? Number(balance.data.formatted).toFixed(4)+" ETH" : "— ETH") : "SOL wallet"}</strong><small>{isConnected && address ? address.slice(0,8)+"…"+address.slice(-6) : "Connect your wallet"}</small></article><article><span><Sparkles size={14}/> CREATED TOKENS</span><strong>{created.length}</strong><small>Recent Base launches</small></article><article><span><Activity size={14}/> INDEXED TRADES</span><strong>{historyCount}</strong><small>Wallet activity</small></article><article><span><ChartNoAxesCombined size={14}/> NETWORK</span><strong>{network === "base" ? "Base Sepolia" : "Solana Mainnet"}</strong><small>Selected wallet network</small></article></div>
          <section className="terminal-panel"><div className="terminal-panel-heading"><div><span className="terminal-panel-kicker">YOUR ACTIVITY</span><h2>Created tokens</h2></div></div>{!isConnected ? <div className="terminal-empty-state">Connect your wallet to view your launches.</div> : created.length === 0 ? <div className="terminal-empty-state">No Base tokens created by this wallet yet.</div> : <div className="terminal-created-list">{created.map((token) => <a key={token.token_address} href={"/token/"+token.token_address}><span className="terminal-token-avatar">{token.symbol.slice(0,1)}</span><span><b>{token.name}</b><small>{"$"+token.symbol}</small></span><i>{token.status}</i><span className="terminal-created-address">{token.token_address.slice(0,7)}…{token.token_address.slice(-5)}</span></a>)}</div>}</section>
        </>}
        {tab === "settings" && <>
          <div className="terminal-page-heading"><div><div className="terminal-eyebrow">PREFERENCES</div><h1>Settings</h1><p>Manage the active network and connected wallet.</p></div></div>
          <section className="terminal-panel terminal-settings-panel"><div className="terminal-settings-row"><div><b>Active network</b><small>{network === "base" ? "Base Sepolia · Chain ID 84532" : "Solana Mainnet · SPL"}</small></div><button type="button" className="terminal-secondary-button" onClick={() => setNetwork(network === "base" ? "solana" : "base")}>Switch network <ChevronDown size={14}/></button></div><div className="terminal-settings-row"><div><b>Wallet connection</b><small>{isConnected && address ? address : "No EVM wallet connected"}</small></div><WalletButton/></div><div className="terminal-settings-row"><div><b>MintOS application</b><small>Installable progressive web app</small></div><span className="terminal-status-tag">PWA ENABLED</span></div></section>
        </>}
      </div>
      <footer className="terminal-footer"><BrandLogo footer/><span>MintOS © 2026</span><small>Built for onchain launches · Base + Solana</small></footer>
    </div>
    <nav className="terminal-mobile-nav" aria-label="Mobile navigation">{navigation.slice(0,4).map(({id,label,icon:Icon})=><button type="button" key={id} className={tab===id?"active":""} onClick={() => changeTab(id)}><Icon size={18}/><span>{label === "Create token" ? "Create" : label}</span></button>)}</nav>
  </main>;
}
