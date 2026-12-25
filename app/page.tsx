import Link from "next/link";
import { WalletButton } from "@/components/wallet-button";
import { CreateTokenForm } from "@/components/create-token-form";
import {
  ArrowDownUp, ArrowRight, ArrowUpRight, BadgeCheck, BarChart3, ChevronDown,
  CircleHelp, Compass, Flame, Globe2, Menu, Plus, Search, ShieldCheck,
  Sparkles, Wallet, Zap
} from "lucide-react";

const networks = [
  { name: "Base", symbol: "ETH", status: "Live for testnet", color: "base", active: true },
  { name: "BNB Chain", symbol: "BNB", status: "Coming later", color: "bnb", active: false },
  { name: "Solana", symbol: "SOL", status: "Coming later", color: "sol", active: false }
];
const filters = ["Trending", "New", "Graduating"];

export default function Home() {
  return (
    <main className="site-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="MintOS home"><span className="brand-mark"><span /></span><span>mint<span className="brand-os">os</span></span></Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a className="nav-link active" href="#discover"><Compass size={16} /> Discover</a>
          <a className="nav-link" href="#how-it-works">How it works</a>
          <Link className="nav-link" href="/simulator">Economics lab</Link>
          <a className="nav-link" href="#networks">Networks <ChevronDown size={14} /></a>
        </nav>
        <div className="top-actions">
          <a className="create-link" href="#create"><Plus size={16} /> Create token</a>
          <WalletButton />
          <button className="mobile-menu" aria-label="Open menu" type="button"><Menu size={20} /></button>
        </div>
      </header>

      <section className="hero" id="discover">
        <div className="hero-copy">
          <div className="eyebrow"><span className="pulse-dot" /> THE FAIR-LAUNCH TOKEN MARKET</div>
          <h1>Ideas become<br /><span>on-chain.</span></h1>
          <p className="hero-description">Launch a token in minutes. Discover what’s next. Trade on transparent rules, from the very first buy.</p>
          <div className="hero-actions"><a className="primary-button" href="#create">Launch a token <ArrowUpRight size={17} /></a><a className="secondary-button" href="#how-it-works">Explore how it works <ArrowRight size={16} /></a></div>
          <div className="hero-proof"><span><ShieldCheck size={15} /> Fair-launch rules</span><i /><span><Zap size={15} /> Built for Base</span><i /><span><Globe2 size={15} /> Multi-chain ready</span></div>
        </div>
        <div className="hero-art" aria-label="Abstract MintOS token launch illustration">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" /><div className="hero-glow" />
          <div className="floating-chip chip-top"><span className="chip-icon">M</span><span><b>Fair launch</b><small>Same rules for everyone</small></span><BadgeCheck size={17} /></div>
          <div className="coin-core"><span className="coin-ring">M</span><span className="coin-caption">MINTOS / BASE</span></div>
          <div className="floating-chip chip-bottom"><span className="live-bars"><i /><i /><i /><i /></span><span><b>Transparent by design</b><small>Rules enforced on-chain</small></span><ArrowUpRight size={17} /></div>
        </div>
      </section>

      <section className="network-strip" id="networks">
        <div className="strip-intro"><span className="strip-label">CHOOSE YOUR NETWORK</span><strong>One marketplace.<br />More ecosystems ahead.</strong></div>
        <div className="network-list">{networks.map((network) => (
          <div className={`network-card ${network.active ? "network-active" : "network-muted"}`} key={network.name}>
            <span className={`network-icon ${network.color}`}>{network.color === "base" ? "B" : network.color === "bnb" ? "◆" : "◎"}</span>
            <span className="network-meta"><b>{network.name}</b><small>{network.status}</small></span><span className="network-symbol">{network.symbol}</span>
          </div>
        ))}</div>
      </section>

      <section className="market-section">
        <div className="section-heading"><div><div className="eyebrow"><span className="tiny-spark"><Sparkles size={13} /></span> THE MARKET</div><h2>Find your next <span>signal.</span></h2><p>Explore tokens launched through MintOS. Every launch starts with the same rules.</p></div><a className="view-all" href="#discover">View all tokens <ArrowUpRight size={15} /></a></div>
        <div className="market-toolbar">
          <div className="market-tabs">{filters.map((filter, index) => <button key={filter} className={index === 0 ? "filter-tab selected" : "filter-tab"} type="button">{index === 0 && <Flame size={15} />}{filter}</button>)}</div>
          <label className="search-field"><Search size={16} /><input placeholder="Search tokens" aria-label="Search tokens" /><kbd>⌘ K</kbd></label>
        </div>
        <div className="table-wrap">
          <div className="token-table-head"><span>TOKEN</span><span>PRICE</span><span>24H VOLUME</span><span>MARKET CAP</span><span>PROGRESS</span><span /></div>
          <div className="empty-market"><div className="empty-icon"><BarChart3 size={22} /></div><strong>The market is warming up.</strong><p>No tokens have launched on MintOS yet.<br />Be among the first to bring an idea on-chain.</p><a href="#create">Create the first token <ArrowRight size={15} /></a></div>
        </div>
        <div className="market-footnote"><span><CircleHelp size={14} /> Token data is indexed from on-chain events.</span><span>Testnet preview <i className="status-indicator" /></span></div>
      </section>

      <section className="create-banner" id="create">
        <div className="banner-orb" /><div className="banner-icon"><Zap size={20} /></div>
        <div className="banner-copy"><span className="eyebrow">YOUR IDEA, YOUR TOKEN</span><h2>Ready to make it real?</h2><p>Token creation has no MintOS platform fee. You only pay the network gas required to deploy.</p></div>
        <div className="banner-form-wrap"><CreateTokenForm factoryAddress={process.env.NEXT_PUBLIC_MINTOS_FACTORY_ADDRESS} /></div>
      </section>

      <section className="steps-section" id="how-it-works">
        <div className="section-heading compact-heading"><div><div className="eyebrow">SIMPLE BY DESIGN</div><h2>From idea to <span>market.</span></h2></div><span className="steps-note">Three steps. Transparent rules.</span></div>
        <div className="steps-grid">
          <article className="step-card"><span className="step-number">01</span><div className="step-icon"><Wallet size={19} /></div><h3>Connect your wallet</h3><p>Use a compatible wallet on Base. Your keys stay yours; MintOS never takes custody.</p></article>
          <article className="step-card"><span className="step-number">02</span><div className="step-icon"><Sparkles size={19} /></div><h3>Create your token</h3><p>Choose a name, ticker and image. Every launch follows the same fixed-supply rules.</p></article>
          <article className="step-card"><span className="step-number">03</span><div className="step-icon"><ArrowDownUp size={19} /></div><h3>Trade transparently</h3><p>Buy and sell through a bonding curve, with the 1% platform fee shown before you sign.</p></article>
        </div>
      </section>

      <footer className="footer">
        <Link className="brand footer-brand" href="/"><span className="brand-mark"><span /></span><span>mint<span className="brand-os">os</span></span></Link>
        <span>Built for ideas that move on-chain.</span>
        <div><a href="#how-it-works">How it works</a><a href="#networks">Networks</a><a href="https://base.org" target="_blank" rel="noreferrer">Base <ArrowUpRight size={12} /></a></div>
        <small>© {new Date().getFullYear()} MintOS. Testnet preview.</small>
      </footer>
    </main>
  );
}
