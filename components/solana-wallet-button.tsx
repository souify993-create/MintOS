"use client";

import { useEffect, useState } from "react";
import { Connection, PublicKey } from "@solana/web3.js";
import { ChevronDown, Copy, LogOut, Wallet } from "lucide-react";

type SolanaProvider = {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: PublicKey | null;
  connect: () => Promise<{ publicKey?: PublicKey } | void>;
  disconnect: () => Promise<void>;
};

declare global {
  interface Window {
    phantom?: { solana?: SolanaProvider };
    solflare?: SolanaProvider;
    solana?: SolanaProvider;
  }
}

const MAINNET_RPC = "https://api.mainnet-beta.solana.com";
const connection = new Connection(MAINNET_RPC, "confirmed");

function getWallets() {
  if (typeof window === "undefined") return [];
  const candidates = [
    { name: "Phantom", provider: window.phantom?.solana ?? (window.solana?.isPhantom ? window.solana : undefined) },
    { name: "Solflare", provider: window.solflare ?? (window.solana?.isSolflare ? window.solana : undefined) }
  ];
  return candidates.filter((item): item is { name: string; provider: SolanaProvider } => Boolean(item.provider));
}

export function SolanaWalletButton() {
  const [open, setOpen] = useState(false);
  const [wallet, setWallet] = useState<{ name: string; provider: SolanaProvider } | null>(null);
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!address) { setBalance(null); return; }
    let active = true;
    const load = async () => {
      try {
        const lamports = await connection.getBalance(new PublicKey(address), "confirmed");
        if (active) setBalance((lamports / 1_000_000_000).toFixed(4));
      } catch {
        if (active) setBalance(null);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [address]);

  async function connect(name: string, provider: SolanaProvider) {
    try {
      setError("");
      const result = await provider.connect();
      const publicKey = result?.publicKey ?? provider.publicKey;
      if (!publicKey) throw new Error("The wallet did not return a public address.");
      setWallet({ name, provider });
      setAddress(publicKey.toBase58());
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Wallet connection failed.");
    }
  }

  async function disconnect() {
    try { await wallet?.provider.disconnect(); } finally {
      setWallet(null);
      setAddress("");
      setOpen(false);
    }
  }

  async function copyAddress() {
    if (address) await navigator.clipboard.writeText(address);
  }

  return (
    <div className="wallet-wrap">
      <button className={"wallet-button" + (address ? " connected" : "")} type="button" onClick={() => setOpen(!open)}>
        {address ? <><span className="wallet-status" />{address.slice(0, 4)}…{address.slice(-4)}<ChevronDown size={14}/></> : <><Wallet size={16}/>Connect Solana wallet<ChevronDown size={14}/></>}
      </button>
      {open && <div className="wallet-menu">
        {address ? <>
          <div className="wallet-menu-heading">Solana Mainnet · {wallet?.name}</div>
          <div className="wallet-address">{address.slice(0, 8)}…{address.slice(-8)}</div>
          <div className="wallet-balance-card"><span>SOL balance</span><strong>{balance === null ? "Loading…" : balance + " SOL"}</strong></div>
          <button className="wallet-menu-item" onClick={copyAddress}><Copy size={14}/>Copy address</button>
          <button className="wallet-menu-item danger" onClick={() => void disconnect()}><LogOut size={14}/>Disconnect</button>
        </> : <>
          <div className="wallet-menu-heading">Connect to Solana Mainnet</div>
          {getWallets().map(({ name, provider }) => <button className="wallet-menu-item" key={name} onClick={() => void connect(name, provider)}>{name}<span>Connect</span></button>)}
          {getWallets().length === 0 && <p className="wallet-menu-note">Install Phantom or Solflare, then reopen MintOS in that wallet's browser.</p>}
          {error && <p className="wallet-error">{error}</p>}
        </>}
      </div>}
    </div>
  );
}
