"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, Compass, Plus, ChartNoAxesCombined, FlaskConical, House } from "lucide-react";
import { WalletButton } from "@/components/wallet-button";
import { BrandLogo } from "@/components/brand-logo";

export function SiteHeader({ tokenPage = false }: { tokenPage?: boolean }) {
  const [open, setOpen] = useState(false);
  const prefix = tokenPage ? "/" : "";
  const links = [
    { href: prefix + "#discover", label: "Home", icon: House },
    { href: prefix + "#market", label: "Explore Market", icon: Compass },
    { href: prefix + "#create", label: "Create Token", icon: Plus },
    { href: "/simulator", label: "Economics Lab", icon: FlaskConical },
  ];
  return (
    <header className="topbar mintos-topbar">
      <BrandLogo />
      <nav className="desktop-nav mintos-nav" aria-label="Main navigation">
        {links.map(({ href, label, icon: Icon }) => (
          <Link className="nav-link" href={href} key={label}><Icon size={16}/>{label}</Link>
        ))}
        <Link className="nav-link" href={prefix + "#how-it-works"}><ChartNoAxesCombined size={16}/>How it works</Link>
      </nav>
      <div className="top-actions">
        <Link className="create-link" href={prefix + "#create"}><Plus size={16}/> Create token</Link>
        <WalletButton />
        <button className="mobile-menu" type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={21}/> : <Menu size={21}/>}
        </button>
      </div>
      {open && <nav className="mobile-nav-panel" aria-label="Mobile navigation">
        {links.map(({ href, label, icon: Icon }) => (
          <Link href={href} key={label} onClick={() => setOpen(false)}><Icon size={17}/>{label}</Link>
        ))}
        <Link href={prefix + "#how-it-works"} onClick={() => setOpen(false)}><ChartNoAxesCombined size={17}/>How it works</Link>
      </nav>}
    </header>
  );
}
