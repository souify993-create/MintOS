"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, House, ChartNoAxesCombined, Plus, Wallet, ChevronDown, FlaskConical } from "lucide-react";
import { WalletButton } from "@/components/wallet-button";
import { BrandLogo } from "@/components/brand-logo";

export function SiteHeader({ tokenPage = false }: { tokenPage?: boolean }) {
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const prefix = tokenPage ? "/" : "";
  const links = [
    { href: prefix + "#discover", label: "Home", icon: House },
    { href: prefix + "#market", label: "Trade", icon: ChartNoAxesCombined },
    { href: prefix + "#create", label: "Create Token", icon: Plus },
    { href: prefix + "#wallet", label: "My Wallet", icon: Wallet },
  ];
  return (
    <header className="topbar mintos-topbar">
      <BrandLogo />
      <nav className="desktop-nav mintos-nav" aria-label="Main navigation">
        {links.map(({ href, label, icon: Icon }, index) => (
          <Link className={"nav-link" + (index === 0 && !tokenPage ? " active" : "")} href={href} key={label}><Icon size={16}/>{label}</Link>
        ))}
        <div className="pink-more-wrap">
          <button className="nav-link pink-more-button" type="button" onClick={() => setMoreOpen(!moreOpen)}>More <ChevronDown size={15}/></button>
          {moreOpen ? <div className="pink-more-menu"><Link href="/simulator" onClick={() => setMoreOpen(false)}><FlaskConical size={15}/> Economics Lab</Link><Link href="#how-it-works" onClick={() => setMoreOpen(false)}>How it works</Link></div> : null}
        </div>
      </nav>
      <div className="top-actions">
        <WalletButton />
        <button className="mobile-menu" type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={21}/> : <Menu size={21}/>}
        </button>
      </div>
      {open && <nav className="mobile-nav-panel" aria-label="Mobile navigation">
        {links.map(({ href, label, icon: Icon }) => <Link href={href} key={label} onClick={() => setOpen(false)}><Icon size={17}/>{label}</Link>)}
        <Link href="/simulator" onClick={() => setOpen(false)}><FlaskConical size={17}/>Economics Lab</Link>
      </nav>}
    </header>
  );
}
