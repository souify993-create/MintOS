"use client";

import { useState } from "react";
import { useAccount, useBalance } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { useConnector } from "@solana/connector/react";
import { Activity, ArrowDownUp, ArrowUpRight, ChevronDown, Flame, Globe2, Menu, Plus, Rocket, Search, Sparkles, Wallet, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { WalletButton } from "@/components/wallet-button";
import { SolanaWalletButton } from "@/components/solana-wallet-button";
import { CreateTokenForm } from "@/components/create-token-form";
import { SolanaCreateTokenForm } from "@/components/solana-create-token-form";
import { TokenMarket } from "@/components/token-market";

type View = "home" | "markets" | "create" | "wallet" | "external" | "airdrops";
type Chain = "base" | "solana";

const external = [
  { name: "Pump.fun", chain: "Solana", url: "https://pump.fun/" },
  { name: "Raydium", chain: "Solana", url: "https://raydium.io/" },
  { name: "Clanker", chain: "Base", url: "https://clanker.world/" },
  { name: "Uniswap", chain: "Base · EVM", url: "https://app.uniswap.org/" },
  { name: "Four.meme", chain: "BNB Chain", url: "https://four.meme/" },
  { name: "PancakeSwap", chain: "BNB Chain", url: "https://pancakeswap.finance/" },
];

export function MintOSReferenceHome() {
  const [view, setView] = useState<View>("home");
  const [chain, setChain] = useState<Chain>("base");
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const { address, isConnected, chainId } = useAccount();
  const { account: solanaAddress, isConnected: isSolanaConnected } = useConnector();
  const balance = useBalance({ address, chainId: baseSepolia.id, query: { enabled: Boolean(address && chain === "base"), refetchInterval: 15000 } });
  const wallet = chain === "base" ? <WalletButton /> : <SolanaWalletButton />;
  const go = (next: View) => { setView(next); setMenuOpen(false); setMoreOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); };

  return <main className="mintos-reference">
    <div className="mintos-ticker" aria-label="Market status">
      <div className="mintos-ticker-track">
        <span><i/> MINTOS TOKEN INDEX</span><b>◆</b><span>CREATE TOKENS · DISCOVER NEW LAUNCHES · BASE SEPOLIA TESTNET</span><b>◆</b><span>BASE SEPOLIA <em>TESTNET</em></span><b>◆</b><span>SOLANA <em>MAINNET</em></span><b>◆</b><span>FAIR LAUNCH · FIXED SUPPLY</span><b>◆</b>
        <span><i/> MINTOS TOKEN INDEX</span><b>◆</b><span>CREATE TOKENS · EXPLORE LAUNCHES · VERIFY ONCHAIN</span><b>◆</b><span>BASE SEPOLIA <em>TESTNET</em></span><b>◆</b><span>SOLANA <em>MAINNET</em></span><b>◆</b>
      </div>
    </div>
    <header className="mintos-header">
      <div className="mintos-header-inner">
        <BrandLogo />
        <nav className="mintos-main-nav" aria-label="Main navigation">
          <button className={view === "home" ? "selected" : ""} onClick={() => go("home")}>Home</button>
          <button className={view === "markets" ? "selected" : ""} onClick={() => go("markets")}>Trade</button>
          <button className={view === "create" ? "selected" : ""} onClick={() => go("create")}>Create Token</button>
          <button className={view === "wallet" ? "selected" : ""} onClick={() => go("wallet")}>My Wallet</button>
          <div className="mintos-more-wrap">
            <button className={moreOpen ? "selected" : ""} aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}>More <ChevronDown size={14}/></button>
            {moreOpen && <div className="mintos-dropdown">
              <button onClick={() => go("external")}>External Listings</button>
              <button onClick={() => go("airdrops")}>Airdrops Hub</button>
              <div className="mintos-dropdown-label">SELECT NETWORK</div>
              <button onClick={() => { setChain("base"); setMoreOpen(false); }}>Base Sepolia {chain === "base" ? "✓" : ""}</button>
              <button onClick={() => { setChain("solana"); setMoreOpen(false); }}>Solana Mainnet {chain === "solana" ? "✓" : ""}</button>
            </div>}
          </div>
        </nav>
        <div className="mintos-header-actions"><span className="mintos-chain-pill"><i className={chain === "base" ? "base" : "sol"}/>{chain === "base" ? "BASE SEPOLIA" : "SOLANA"}</span>{wallet}</div>
        <button className="mintos-menu-toggle" aria-label="Open navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
      </div>
      {menuOpen && <nav className="mintos-mobile-menu">
        <button onClick={() => go("home")}>Home</button><button onClick={() => go("markets")}>Trade / Markets</button><button onClick={() => go("create")}>Create Token</button><button onClick={() => go("wallet")}>My Wallet</button><button onClick={() => go("external")}>External Listings</button><button onClick={() => go("airdrops")}>Airdrops Hub</button>
        <div className="mintos-mobile-network-label">NETWORK · {chain === "base" ? "BASE SEPOLIA" : "SOLANA MAINNET"}</div><button className={chain === "base" ? "mintos-mobile-network-selected" : ""} aria-pressed={chain === "base"} onClick={() => { setChain("base"); setMenuOpen(false); }}>Base Sepolia · Testnet {chain === "base" ? "✓" : ""}</button><button className={chain === "solana" ? "mintos-mobile-network-selected" : ""} aria-pressed={chain === "solana"} onClick={() => { setChain("solana"); setMenuOpen(false); }}>Solana · Mainnet {chain === "solana" ? "✓" : ""}</button>
      </nav>}
    </header>

    <div className="mintos-page">
      {view === "home" && <>
        <section className="mintos-hero">
          <div className="mintos-hero-image" role="img" aria-label="MintOS rocket launch banner placeholder"><div className="mintos-hero-orbit"/><div className="mintos-hero-rocket"><Rocket size={126} strokeWidth={1.1}/></div></div>
          <div className="mintos-hero-content"><span className="mintos-kicker"><Sparkles size={13}/> THE ONCHAIN TOKEN LAUNCHPAD</span><h1>MintOS</h1><h2>Create. Explore. <span>Discover.</span></h2><p>Create tokens on Solana or Base Sepolia, explore indexed launches, and test Base trading on Sepolia.</p><div className="mintos-hero-actions"><button className="mintos-gold-button" onClick={() => go("markets")}>Explore Market <ArrowUpRight size={16}/></button><button className="mintos-outline-button" onClick={() => go("create")}><Plus size={16}/> Create Token</button></div></div>
          <div className="mintos-hero-bottom"><span><i/> BUILT FOR THE COMMUNITY</span><span>BASE · SOLANA</span></div>
        </section>
        <section className="mintos-promo"><div className="mintos-promo-icon"><Flame size={20}/></div><div><b>Discover the next community token.</b><span>Browse launches indexed by MintOS. Verify every transaction onchain.</span></div><button onClick={() => go("markets")}>Explore tokens <ArrowUpRight size={15}/></button></section>
        <div className="mintos-section-heading"><div><span className="mintos-kicker">THE TOKEN INDEX</span><h2>Top Tokens</h2><p>Recently created tokens from the selected network.</p></div><button className="mintos-text-link" onClick={() => go("markets")}>View all markets <ArrowUpRight size={15}/></button></div>
        <section className="mintos-panel mintos-home-market"><div className="mintos-panel-head"><div><span className="mintos-kicker">INDEXED LISTINGS</span><h3>Explore launches</h3></div><span className="mintos-live-label"><i/> INDEXED DATA</span></div><TokenMarket key={chain} chainKey={chain} searchTerm={search} onSearchTermChange={setSearch}/></section>
        <section className="mintos-home-lower">
          <article className="mintos-panel mintos-chart-preview"><div className="mintos-panel-head"><div><span className="mintos-kicker">MARKET ACTIVITY</span><h3>Token chart &amp; trading</h3></div><span className="mintos-live-label">ONCHAIN</span></div><div className="mintos-chart-empty"><div className="mintos-chart-grid"><span/><span/><span/><span/><span/></div><Activity size={24}/><b>{chain === "base" ? "Select a token to view its chart" : "Base trading is currently available on testnet"}</b><p>{chain === "base" ? "Choose a Base Sepolia token from the market list to open its indexed price history, live curve quote and buy/sell controls." : "Solana token creation and indexed listings are available, but MintOS buy/sell curves are not enabled on Solana yet."}</p><button className="mintos-gold-button" onClick={() => chain === "base" ? go("markets") : setChain("base")}>{chain === "base" ? "Browse tokens" : "Switch to Base Sepolia"} <ArrowUpRight size={15}/></button></div></article>
          <article className="mintos-panel mintos-wallet-summary"><div className="mintos-panel-head"><div><span className="mintos-kicker">YOUR WALLET</span><h3>Wallet overview</h3></div><Wallet size={18}/></div><div className="mintos-wallet-summary-body"><span className="mintos-wallet-status"><i className={(chain === "base" ? isConnected : isSolanaConnected) ? "connected" : ""}/>{(chain === "base" ? isConnected && address : isSolanaConnected && solanaAddress) ? "WALLET CONNECTED" : "NOT CONNECTED"}</span><strong>{chain === "base" ? (isConnected ? chainId !== baseSepolia.id ? "Switch to Base Sepolia" : balance.data ? Number(balance.data.formatted).toFixed(4) + " ETH" : "Balance unavailable" : "— ETH") : "SOL balance"}</strong><small>{chain === "base" && isConnected && address ? address.slice(0,7) + "…" + address.slice(-5) : chain === "base" ? "Connect a wallet to view your balance" : isSolanaConnected && solanaAddress ? solanaAddress.slice(0,7) + "…" + solanaAddress.slice(-5) + " · View SOL balance in wallet menu" : "Connect a Solana wallet to view your address"}</small><button className="mintos-outline-button" onClick={() => go("wallet")}>Open wallet <ArrowUpRight size={14}/></button></div></article>
        </section>
        <section className="mintos-feature-grid"><article className="mintos-feature-card"><div className="mintos-feature-icon"><Plus/></div><span className="mintos-kicker">TOKEN FACTORY</span><h3>Launch your idea</h3><p>Create a fixed-supply token with a simple guided flow. Network fees are paid by your wallet.</p><button onClick={() => go("create")}>Create a token <ArrowUpRight size={15}/></button></article><article className="mintos-feature-card"><div className="mintos-feature-icon"><Wallet/></div><span className="mintos-kicker">YOUR ASSETS</span><h3>Connect your wallet</h3><p>Connect your wallet and check supported network balances.</p><button onClick={() => go("wallet")}>Open wallet <ArrowUpRight size={15}/></button></article><article className="mintos-feature-card"><div className="mintos-feature-icon"><Globe2/></div><span className="mintos-kicker">ECOSYSTEM</span><h3>Explore external markets</h3><p>Find established launchpads and decentralized exchanges by network.</p><button onClick={() => go("external")}>View listings <ArrowUpRight size={15}/></button></article></section>
      </>}
      {view === "markets" && <><div className="mintos-page-title"><span className="mintos-kicker">DISCOVER · COMPARE · EXPLORE</span><h1>All Markets</h1><p>Browse tokens registered in the MintOS onchain index.</p></div><label className="mintos-search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tokens, symbols or addresses"/></label><section className="mintos-panel"><div className="mintos-panel-head"><div><span className="mintos-kicker">MARKET OVERVIEW</span><h3>Token listings</h3></div><span className="mintos-live-label"><i/> INDEXED DATA</span></div><TokenMarket key={chain} chainKey={chain} searchTerm={search} onSearchTermChange={setSearch}/></section></>}
      {view === "create" && <><div className="mintos-page-title"><span className="mintos-kicker">MINTOS TOKEN FACTORY</span><h1>Create Your Token</h1><p>Launch a fixed-supply token on the selected network. Review the details in your wallet before confirming.</p></div><div className="mintos-create-layout"><section className="mintos-panel mintos-create-form"><div className="mintos-panel-head"><div><span className="mintos-kicker">TOKEN DEPLOYMENT</span><h3>Token details</h3></div><span className="mintos-live-label">{chain === "base" ? "ERC-20 · TESTNET" : "SPL · MAINNET"}</span></div>{chain === "base" ? <><div className="mintos-supply"><span>FIXED TOTAL SUPPLY</span><strong>1,000,000,000</strong><small>18 DECIMALS</small></div><CreateTokenForm factoryAddress={process.env.NEXT_PUBLIC_MINTOS_FACTORY_ADDRESS ?? "0x2f7ff87e87cf0ce49c7e629474060bef79996290"}/></> : <SolanaCreateTokenForm/>}</section><aside className="mintos-side-note"><Sparkles/><h3>Fair launch philosophy</h3><p>MintOS token launches use a fixed supply model. Review network, transaction fees and token details before signing.</p><div><span>MintOS creation fee</span><b>Free</b></div><div><span>Token supply</span><b>1 billion</b></div><div><span>Network fees</span><b>Paid by creator</b></div><small>Base is currently configured for Sepolia testnet. Solana creates standard SPL tokens; MintOS bonding-curve trading and automatic DEX listing are not enabled there yet.</small></aside></div></>}
      {view === "wallet" && <><div className="mintos-page-title"><span className="mintos-kicker">ACCOUNT</span><h1>My Wallet</h1><p>Connect a wallet to view its network balance and use MintOS features.</p><div className="mintos-wallet-networks" role="group" aria-label="Wallet network"><button type="button" className={chain === "base" ? "selected" : ""} aria-pressed={chain === "base"} onClick={() => setChain("base")}><i className="base"/>Base Sepolia <small>Testnet</small></button><button type="button" className={chain === "solana" ? "selected" : ""} aria-pressed={chain === "solana"} onClick={() => setChain("solana")}><i className="sol"/>Solana <small>Mainnet</small></button></div></div><section className="mintos-panel mintos-wallet-panel"><div className="mintos-panel-head"><div><span className="mintos-kicker">WALLET CONNECTION</span><h3>{chain === "base" ? "Base Sepolia wallet" : "Solana Mainnet wallet"}</h3></div><span className="mintos-live-label">SELF-CUSTODY</span></div><p>MintOS does not hold your private keys. Connect your wallet using the button in the header to view your address and balance.</p><div className="mintos-wallet-connect">{wallet}</div><div className="mintos-wallet-balance"><span>CONNECTED ACCOUNT</span><strong>{chain === "base" ? (isConnected && address ? address.slice(0,10) + "…" + address.slice(-8) : "Not connected") : (isSolanaConnected && solanaAddress ? solanaAddress.slice(0,10) + "…" + solanaAddress.slice(-8) : "Not connected")}</strong><span>{chain === "base" ? "BASE SEPOLIA BALANCE" : "SOLANA BALANCE"}</span><strong>{chain === "base" ? (isConnected ? chainId !== baseSepolia.id ? "Switch wallet to Base Sepolia" : balance.data ? Number(balance.data.formatted).toFixed(5) + " ETH" : "Balance unavailable" : "—") : "View live SOL balance in the connected wallet menu"}</strong><small>{chain === "base" ? "Testnet ETH has no mainnet value." : "Solana balance is displayed in the wallet connection menu."}</small></div></section><section className="mintos-wallet-info"><div><Wallet/><b>Wallet-controlled</b><span>Transactions are signed by your connected wallet.</span></div><div><Activity/><b>Onchain activity</b><span>Token and transaction details are linked to their network explorer.</span></div></section></>}
      {view === "external" && <><div className="mintos-page-title"><span className="mintos-kicker">THE BROADER ECOSYSTEM</span><h1>External Listings</h1><p>Explore independent launchpads and decentralized exchanges. These services are not operated by MintOS.</p></div><div className="mintos-external-grid">{external.map(item => <a className="mintos-external-card" key={item.name} href={item.url} target="_blank" rel="noreferrer"><span className="mintos-external-icon"><Globe2/></span><span><b>{item.name}</b><small>{item.chain}</small></span><ArrowUpRight size={17}/></a>)}</div></>}
      {view === "airdrops" && <><div className="mintos-page-title"><span className="mintos-kicker">COMMUNITY REWARDS</span><h1>Airdrops Hub</h1><p>Discover official MintOS reward campaigns and eligibility announcements.</p></div><section className="mintos-panel mintos-coming"><div><Sparkles size={28}/><h2>No active campaigns yet</h2><p>There are no verified MintOS airdrop campaigns available right now. We will show campaigns here when eligibility and claim rules are backed by a live program.</p></div></section></>}
    </div>
    <footer className="mintos-footer"><BrandLogo footer/><span>© MintOS 2026</span><span>CREATE · TRADE · DISCOVER</span><a href={chain === "base" ? "https://sepolia.basescan.org/" : "https://explorer.solana.com/"} target="_blank" rel="noreferrer">{chain === "base" ? "Base Sepolia explorer" : "Solana explorer"} <ArrowUpRight size={12}/></a></footer>
    <nav className="mintos-bottom-nav"><button className={view === "home" ? "active" : ""} onClick={() => go("home")}><Activity/><span>Home</span></button><button className={view === "markets" ? "active" : ""} onClick={() => go("markets")}><ArrowDownUp/><span>Trade</span></button><button className={view === "create" ? "active" : ""} onClick={() => go("create")}><Plus/><span>Create</span></button><button className={view === "airdrops" ? "active" : ""} onClick={() => go("airdrops")}><Sparkles/><span>Airdrops</span></button><button className={view === "wallet" ? "active" : ""} onClick={() => go("wallet")}><Wallet/><span>Wallet</span></button></nav>
  </main>;
}
