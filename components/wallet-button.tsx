"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, LogOut, Wallet } from "lucide-react";
import { useAccount, useBalance, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { baseSepolia } from "wagmi/chains";

function shortAddress(address: string) {
  return address.slice(0, 6) + "…" + address.slice(-4);
}

function prettyBalance(value?: string) {
  if (!value) return "Loading…";
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString(undefined, { maximumFractionDigits: 5 }) : "—";
}

export function WalletButton() {
  const [open, setOpen] = useState(false);
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const ethBalance = useBalance({
    address,
    chainId: baseSepolia.id,
    query: { enabled: Boolean(address && chainId === baseSepolia.id), refetchInterval: 15000 },
  });

  async function copyAddress() {
    if (address) await navigator.clipboard.writeText(address);
  }

  if (isConnected && address) {
    return (
      <div className="wallet-wrap">
        <button className="wallet-button connected" type="button" onClick={() => setOpen(!open)}>
          <span className="wallet-status" /> {shortAddress(address)} <ChevronDown size={14} />
        </button>
        {open && <div className="wallet-menu">
          <div className="wallet-menu-heading"><span className="wallet-status" /> Wallet connected</div>
          <div className="wallet-address">{shortAddress(address)}</div>
          <div className="wallet-balance-card">
            <span>ETH balance</span>
            <strong>{chainId === baseSepolia.id ? prettyBalance(ethBalance.data?.formatted) + " ETH" : "Switch network to view"}</strong>
            {ethBalance.isError && <small>Balance temporarily unavailable</small>}
          </div>
          {chainId !== baseSepolia.id && <button className="wallet-menu-item" onClick={() => switchChain({ chainId: baseSepolia.id })} disabled={isSwitching}>{isSwitching ? "Switching…" : "Switch to Base Sepolia"}</button>}
          <button className="wallet-menu-item" onClick={copyAddress}><Copy size={14}/> Copy address</button>
          <button className="wallet-menu-item danger" onClick={() => { disconnect(); setOpen(false); }}><LogOut size={14}/> Disconnect</button>
        </div>}
      </div>
    );
  }

  return (
    <div className="wallet-wrap">
      <button className="wallet-button" type="button" onClick={() => setOpen(!open)}><Wallet size={16}/> Connect wallet <ChevronDown size={14}/></button>
      {open && <div className="wallet-menu">
        <div className="wallet-menu-heading">Connect a wallet</div>
        <p className="wallet-menu-note">MintOS currently connects to Base Sepolia testnet.</p>
        {connectors.map((connector) => (
          <button className="wallet-menu-item" key={connector.uid} disabled={isPending} onClick={() => connect({ connector })}>
            <span>{connector.name}</span>{isPending ? <span className="menu-muted">Connecting…</span> : <ChevronDown size={13}/>}
          </button>
        ))}
        {error && <p className="wallet-error">{error.message}</p>}
        <div className="wallet-menu-foot"><Check size={13}/> Your wallet keeps control of your keys.</div>
      </div>}
    </div>
  );
}
