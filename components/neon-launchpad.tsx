"use client";

import { useEffect, useMemo, useState } from "react";
import { Menu, X, ArrowDownUp, ArrowLeftRight, ChartNoAxesCombined, ChevronRight, Coins, Flame, History, ImagePlus, LayoutDashboard, Rocket, Settings, Zap } from "lucide-react";
import { useAccount, useBalance } from "wagmi";
import { BrandLogo } from "@/components/brand-logo";
import { WalletButton } from "@/components/wallet-button";
import { SolanaWalletButton } from "@/components/solana-wallet-button";
import { SolanaCreateTokenForm } from "@/components/solana-create-token-form";
import { CreateTokenForm } from "@/components/create-token-form";
import { TokenMarket } from "@/components/token-market";
import { createSupabaseBrowserClient } from "@/lib/supabase";

type Tab = "deploy" | "curves" | "swap" | "dashboard" | "settings";

export function NeonLaunchpad() {
  const [tab, setTab] = useState<Tab>("deploy");
  const [network, setNetwork] = useState<"base" | "solana">("base");
  const [mobileMenu, setMobileMenu] = useState(false);
  const { address, isConnected } = useAccount();
  const balance = useBalance({ address, query: { enabled: Boolean(address), refetchInterval: 15000 } });
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [created, setCreated] = useState<{name:string;symbol:string;token_address:string;status:string}[]>([]);
  const [historyCount, setHistoryCount] = useState(0);

  useEffect(() => {
    if (!supabase || !address) return;
    let active = true;
    const load = async () => {
      const [tokens, trades] = await Promise.all([
        supabase.from("tokens").select("name,symbol,token_address,status").eq("creator_address", address.toLowerCase()).eq("chain_key","base").order("created_at",{ascending:false}).limit(10),
        supabase.from("trades").select("id",{count:"exact",head:true}).eq("trader_address",address.toLowerCase())
      ]);
      if (!active) return;
      setCreated((tokens.data ?? []) as {name:string;symbol:string;token_address:string;status:string}[]);
      setHistoryCount(trades.count ?? 0);
    };
    void load();
    const interval = window.setInterval(() => void load(),20000);
    return () => { active = false; window.clearInterval(interval); };
  },[supabase,address]);

  const nav: {id:Tab;label:string;icon:typeof Rocket}[] = [
    {id:"deploy",label:"Deploy",icon:Rocket},
    {id:"curves",label:"Curves",icon:ChartNoAxesCombined},
    {id:"swap",label:"Swap",icon:ArrowLeftRight},
    {id:"dashboard",label:"Dashboard",icon:LayoutDashboard},
    {id:"settings",label:"Settings",icon:Settings}
  ];
  const changeTab=(next:Tab)=>{setTab(next);setMobileMenu(false);};

  return <main className="neon-shell">
    <header className="neon-topbar">
      <div className="neon-status"><span className="neon-wallet-mini">{network === "base" ? (isConnected && address ? address.slice(0,4)+"…"+address.slice(-4) : "Wallet not connected")+" · "+(balance.data ? Number(balance.data.formatted).toFixed(3)+" ETH" : "—") : "SOLANA MAINNET · PHANTOM / SOLFLARE"}</span><span className="neon-network"><i/> {network === "base" ? "BASE SEPOLIA" : "SOLANA MAINNET"} · MINTOS v1.3</span></div>
      <div className="neon-brand-row"><BrandLogo/><div className="neon-brand-sub">MULTI-CHAIN TOKEN ENGINE</div></div>
      <nav className="neon-desktop-nav">{nav.map(({id,label,icon:Icon})=><button key={id} className={tab===id?"active":""} onClick={()=>changeTab(id)}><Icon size={14}/>{label}</button>)}</nav>
      <div className="neon-wallet-action">{network === "solana" ? <SolanaWalletButton/> : <WalletButton/>}<button className="neon-menu-toggle" onClick={()=>setMobileMenu(!mobileMenu)} aria-label="Toggle menu">{mobileMenu?<X size={18}/>:<Menu size={18}/>}</button></div>
      {mobileMenu&&<nav className="neon-mobile-menu">{nav.map(({id,label,icon:Icon})=><button key={id} onClick={()=>changeTab(id)}><Icon size={16}/>{label}</button>)}</nav>}
    </header>

    <div className="neon-network-switch" aria-label="Choose network"><button className={network === "base" ? "active" : ""} onClick={() => setNetwork("base")}>BASE · SEPOLIA</button><button className={network === "solana" ? "active" : ""} onClick={() => setNetwork("solana")}>SOLANA · MAINNET</button></div>

    <div className="neon-tab-pills">{nav.slice(0,4).map(({id,label,icon:Icon})=><button key={id} className={tab===id?"active":""} onClick={()=>changeTab(id)}><Icon size={13}/>{label}</button>)}</div>

    {tab==="deploy"&&<section className="neon-section">
      <div className="neon-section-title"><div><span className="neon-kicker">CREATE YOUR NEXT ASSET</span><h1>Token Generator</h1><p>{network === "base" ? "Launch a fixed-supply token on Base Sepolia." : "Create and list a real SPL token on Solana Mainnet."}</p></div><span className="neon-index">01 / DEPLOY</span></div>
      <div className="neon-panel neon-form-panel"><div className="neon-panel-heading"><span><Rocket size={17}/></span><div><b>Deploy token</b><small>{network === "base" ? "BASE SEPOLIA · ERC-20" : "SOLANA MAINNET · SPL TOKEN"}</small></div><i className="neon-live-dot"/></div>
        {network === "base" && <div className="neon-fixed-supply"><span>Total supply</span><strong>1,000,000,000</strong><small>FIXED SUPPLY · 18 DECIMALS</small></div>}
        {network === "base" ? <CreateTokenForm factoryAddress={process.env.NEXT_PUBLIC_MINTOS_FACTORY_ADDRESS ?? "0x2f7ff87e87cf0ce49c7e629474060bef79996290"}/> : <SolanaCreateTokenForm/>}
        {network === "base" && <div className="neon-form-foot"><span><ImagePlus size={14}/> TOKEN ARTWORK</span><span>PNG / JPG / WEBP · MAX 2 MB</span></div>}
      </div>
      <div className="neon-utility-banner"><Zap size={15}/><span><b>{network === "base" ? "BASE TESTNET" : "SOLANA MAINNET"}</b> · {network === "base" ? "Existing Base testnet engine remains available." : "SPL token creation is live; curve trading is not enabled yet."}</span></div>
    </section>}

    {tab==="curves"&&<section className="neon-section">
      <div className="neon-section-title"><div><span className="neon-kicker">DISCOVER THE MARKET</span><h1>Live Curves</h1><p>{network === "base" ? "Explore recently launched Base Sepolia tokens and open their live curve." : "Explore Solana SPL tokens created through MintOS."}</p></div><span className="neon-index">02 / MARKET</span></div>
      <div className="neon-market-filters"><span className="selected"><i/> Live Tokens</span><span>New</span><span>Trending</span><span>Almost Out</span></div>
      <div className="neon-panel neon-market-panel"><div className="neon-panel-heading"><span><Flame size={17}/></span><div><b>Token launches</b><small>{network === "base" ? "INDEXED ON BASE SEPOLIA" : "MINTOS SOLANA LAUNCHES"}</small></div><span className="neon-live-label">"LIVE LISTINGS"</span></div><TokenMarket chainKey={network}/></div>
    </section>}

    {tab==="swap"&&<section className="neon-section">
      <div className="neon-section-title"><div><span className="neon-kicker">TRADE ON THE CURVE</span><h1>Swap</h1><p>Choose a live token to buy or sell through its bonding curve.</p></div><span className="neon-index">03 / TRADE</span></div>
      {network === "base" ? <div className="neon-panel neon-swap-panel"><div className="neon-swap-icon"><ArrowDownUp size={27}/></div><h2>Trade a token</h2><p>MintOS uses the on-chain bonding curve for each Base launch. Open a token to see the live quote, set slippage and confirm the swap in your wallet.</p><button className="neon-primary" onClick={()=>changeTab("curves")}>Explore live tokens <ChevronRight size={16}/></button></div> : <div className="neon-panel neon-swap-panel"><div className="neon-swap-icon"><ArrowDownUp size={27}/></div><h2>Solana trading is next</h2><p>Your SPL tokens are real and transferable. Bonding-curve buy and sell will be added in a later update.</p><button className="neon-primary" onClick={()=>changeTab("curves")}>Explore Solana tokens <ChevronRight size={16}/></button></div>}
    </section>}

    {tab==="dashboard"&&<section className="neon-section">
      <div className="neon-section-title"><div><span className="neon-kicker">YOUR MINTOS ACCOUNT</span><h1>User Dashboard</h1><p>Wallet overview and launch activity for the selected network.</p></div><span className="neon-index">04 / ACCOUNT</span></div>
      <div className="neon-panel neon-portfolio"><span className="neon-kicker">TOTAL PORTFOLIO VALUE</span><strong>{network === "base" ? (balance.data?Number(balance.data.formatted).toFixed(4)+" ETH":"Connect wallet") : "SOL balance in wallet"}</strong><small>{network === "base" ? (isConnected&&address?address.slice(0,8)+"…"+address.slice(-6):"Your wallet balance will appear here") : "View your live SOL balance in Phantom or Solflare"}</small><div className="neon-portfolio-actions">{network === "base" ? <WalletButton/> : <SolanaWalletButton/>}</div></div>
      <div className="neon-dashboard-grid">
        <div className="neon-panel"><div className="neon-panel-heading"><span><Coins size={16}/></span><div><b>My created tokens</b><small>{created.length} FOUND</small></div></div>{!isConnected?<p className="neon-empty">Connect your wallet to view your launches.</p>:created.length===0?<p className="neon-empty">No tokens created by this wallet yet.</p>:created.map(t=><a className="neon-created-row" key={t.token_address} href={"/token/"+t.token_address}><span><b>{t.symbol}</b><small>{t.name}</small></span><i>{t.status}</i><ChevronRight size={15}/></a>)}</div>
        <div className="neon-panel"><div className="neon-panel-heading"><span><History size={16}/></span><div><b>Transaction history</b><small>RECENT ACTIVITY</small></div></div><div className="neon-history-stat"><strong>{historyCount}</strong><span>Indexed trades from this wallet</span></div><button className="neon-outline" onClick={()=>changeTab("curves")}>Browse market</button></div>
      </div>
    </section>}

    {tab==="settings"&&<section className="neon-section"><div className="neon-section-title"><div><span className="neon-kicker">PREFERENCES</span><h1>Settings</h1><p>Network and wallet information.</p></div></div><div className="neon-panel neon-settings-row"><span>Active network</span><b>{network === "base" ? "Base Sepolia" : "Solana Mainnet"}</b><small>{network === "base" ? "Chain ID 84532 · Testnet" : "Mainnet · Phantom / Solflare"}</small></div><div className="neon-panel neon-settings-row"><span>Wallet connection</span><b>{network === "base" ? (isConnected&&address?address.slice(0,8)+"…"+address.slice(-6):"Not connected") : "Solana wallet"}</b>{network === "base" ? <WalletButton/> : <SolanaWalletButton/>}</div></section>}

    <footer className="neon-footer"><BrandLogo/><span>MintOS · Base + Solana</span><small>{network === "base" ? "Base Sepolia testnet" : "Solana Mainnet · SPL token launches"}</small></footer>
    <nav className="neon-bottom-nav">{nav.map(({id,label,icon:Icon})=><button key={id} className={tab===id?"active":""} onClick={()=>changeTab(id)}><Icon size={18}/><span>{label}</span></button>)}</nav>
  </main>;
}
