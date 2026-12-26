"use client";

import { useEffect, useState } from "react";
import { Connection, PublicKey } from "@solana/web3.js";
import { useConnector, useWalletConnectUri, type WalletConnectorId } from "@solana/connector/react";
import { QRCodeSVG } from "qrcode.react";
import { ChevronDown, Copy, ExternalLink, LogOut, Wallet, X } from "lucide-react";

const MAINNET_RPC = "https://solana-mainnet.infura.io/v3/5cd36f697d3b42dc957a4549ebfd9fc0";
const connection = new Connection(MAINNET_RPC, "confirmed");

function isMobileBrowser() {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function metaMaskLink(uri: string) {
  return "metamask://wc?uri=" + encodeURIComponent(uri);
}

function trustWalletLink(uri: string) {
  return "trust://wc?uri=" + encodeURIComponent(uri);
}

export function SolanaWalletButton() {
  const [open, setOpen] = useState(false);
  const [balance, setBalance] = useState<string | null>(null);
  const [balanceStatus, setBalanceStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [connectingId, setConnectingId] = useState("");
  const [showPairing, setShowPairing] = useState(false);
  const [pendingMobileWallet, setPendingMobileWallet] = useState<"metamask" | "trust" | "">("");
  const { connectors, connectWallet, disconnectWallet, isConnected, isConnecting, account, connector } = useConnector();
  const { uri, clearUri } = useWalletConnectUri();
  const address = account ?? "";

  useEffect(() => {
    if (!uri || !pendingMobileWallet) return;
    const target = pendingMobileWallet === "metamask" ? metaMaskLink(uri) : trustWalletLink(uri);
    window.location.href = target;
  }, [uri, pendingMobileWallet]);

  useEffect(() => {
    if (isConnected && pendingMobileWallet) clearUri();
  }, [isConnected, pendingMobileWallet, clearUri]);

  useEffect(() => {
    if (!address) return;
    let active = true;
    const load = async () => {
      try {
        const lamports = await connection.getBalance(new PublicKey(address), "confirmed");
        if (active) {
          setBalance((lamports / 1_000_000_000).toFixed(4));
          setBalanceStatus("ready");
        }
      } catch {
        if (active) {
          setBalance(null);
          setBalanceStatus("error");
        }
      }
    };
    setBalanceStatus("loading");
    void load();
    const timer = window.setInterval(() => void load(), 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [address]);

  async function connect(id: WalletConnectorId) {
    try {
      setError("");
      setConnectingId(id);
      setOpen(false);
      if (id === "wallet-standard:walletconnect" && mobile) {
        clearUri();
        setShowPairing(true);
        setConnectingId("");
        return;
      }
      if (id === "wallet-standard:walletconnect") setShowPairing(true);
      await connectWallet(id);
      setShowPairing(false);
      clearUri();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Wallet connection failed.");
    } finally {
      setConnectingId("");
    }
  }

  async function startMobileWalletConnect(target: "metamask" | "trust") {
    try {
      setError("");
      setPendingMobileWallet(target);
      const walletConnect = connectors.find((item) => item.id === "wallet-standard:walletconnect");
      if (!walletConnect) throw new Error("WalletConnect is unavailable. Please try again.");
      await connectWallet(walletConnect.id);
      setPendingMobileWallet("");
      setShowPairing(false);
      clearUri();
    } catch (cause) {
      setPendingMobileWallet("");
      setError(cause instanceof Error ? cause.message : "Wallet connection failed.");
    }
  }

  async function disconnect() {
    try {
      await disconnectWallet();
    } finally {
      setOpen(false);
      setShowPairing(false);
      setPendingMobileWallet("");
      clearUri();
    }
  }

  async function copyAddress() {
    if (address) await navigator.clipboard.writeText(address);
  }

  async function copyPairingUri() {
    if (uri) await navigator.clipboard.writeText(uri);
  }

  const mobile = isMobileBrowser();

  return (
    <>
      <div className="wallet-wrap">
        <button className={"wallet-button" + (isConnected ? " connected" : "")} type="button" onClick={() => setOpen(!open)}>
          {isConnected && address ? <><span className="wallet-status" />{address.slice(0, 4)}…{address.slice(-4)}<ChevronDown size={14}/></> : <><Wallet size={16}/>{isConnecting ? "Connecting…" : "Connect Solana wallet"}<ChevronDown size={14}/></>}
        </button>
        {open && <div className="wallet-menu">
          {isConnected && address ? <>
            <div className="wallet-menu-heading">Solana Mainnet · {connector?.name ?? "Wallet"}</div>
            <div className="wallet-address">{address.slice(0, 8)}…{address.slice(-8)}</div>
            <div className="wallet-balance-card"><span>SOL balance</span><strong>{balanceStatus === "loading" ? "Loading…" : balanceStatus === "error" ? "Unavailable" : balance + " SOL"}</strong></div>
            <button className="wallet-menu-item" onClick={copyAddress}><Copy size={14}/>Copy address</button>
            <button className="wallet-menu-item danger" onClick={() => void disconnect()}><LogOut size={14}/>Disconnect</button>
          </> : <>
            <div className="wallet-menu-heading">Connect to Solana Mainnet</div>
            {mobile ? <>
              <button className="wallet-menu-item" disabled={isConnecting || Boolean(pendingMobileWallet)} onClick={() => { setOpen(false); setShowPairing(true); setError(""); }}><span className="wallet-choice-name"><Wallet size={16}/>MetaMask</span><span>Connect</span></button>
              <button className="wallet-menu-item" disabled={isConnecting || Boolean(pendingMobileWallet)} onClick={() => { setOpen(false); setShowPairing(true); setError(""); }}><span className="wallet-choice-name"><Wallet size={16}/>Trust Wallet</span><span>Connect</span></button>
              <p className="wallet-menu-note">Choose your wallet in the next step.</p>
            </> : <>
              {connectors.map((item) => (
                <button className="wallet-menu-item" key={item.id} disabled={!item.ready || isConnecting} onClick={() => void connect(item.id)}>
                  <span className="wallet-choice-name">{item.icon ? <img src={item.icon} alt="" width={20} height={20}/> : <Wallet size={16}/>} {item.name}</span>
                  <span>{connectingId === item.id ? "Connecting…" : "Connect"}</span>
                </button>
              ))}
              {connectors.length === 0 && <p className="wallet-menu-note">No compatible wallet detected. Open MintOS inside a compatible wallet app.</p>}
            </>}
            {error && <p className="wallet-error">{error}</p>}
          </>}
        </div>}
      </div>

      {showPairing && !isConnected && <div className="walletconnect-overlay" role="dialog" aria-modal="true" aria-label="Connect Solana wallet">
        <div className="walletconnect-dialog">
          <button className="walletconnect-close" type="button" onClick={() => { setShowPairing(false); setPendingMobileWallet(""); clearUri(); }} aria-label="Close"><X size={18}/></button>
          <span className="walletconnect-kicker">MINTOS · SOLANA</span>
          <h3>Connect your wallet</h3>
          <div className="walletconnect-hint" style={{ marginBottom: 12, padding: 10, border: "1px solid rgba(255,255,255,.18)", borderRadius: 8, fontSize: 12 }}>
            <strong>Connection diagnostics</strong>
            <div>WalletConnect project ID: {process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ? "configured" : "missing"}</div>
            <div>WalletConnect connector: {connectors.some((item) => item.id === "wallet-standard:walletconnect") ? "detected" : "NOT DETECTED"}</div>
            <div>Detected connector IDs: {connectors.length ? connectors.map((item) => item.id).join(", ") : "none"}</div>
          </div>
          {mobile ? <>
            <p>Choose a wallet installed on this phone. Approve the connection in the wallet, then return to MintOS.</p>
            {pendingMobileWallet ? <p className="walletconnect-wait">Preparing {pendingMobileWallet === "metamask" ? "MetaMask" : "Trust Wallet"} connection…</p> : <>
              <button className="walletconnect-open-wallet" type="button" onClick={() => void startMobileWalletConnect("metamask")}><Wallet size={16}/>Continue with MetaMask<ExternalLink size={14}/></button>
              <button className="walletconnect-open-wallet secondary" type="button" onClick={() => void startMobileWalletConnect("trust")}><Wallet size={16}/>Continue with Trust Wallet<ExternalLink size={14}/></button>
              <p className="walletconnect-hint">Choose the wallet app you want to use. MintOS will open it to approve the connection.</p>
            </>}
          </> : <>
            <p>Scan this code with MetaMask, Trust Wallet, or another compatible wallet.</p>
            {uri ? <div className="walletconnect-qr"><QRCodeSVG value={uri} size={220} level="M"/></div> : <p className="walletconnect-wait">Preparing QR code…</p>}
            <p className="walletconnect-hint">Keep this page open while you approve the connection.</p>
          </>}
          {error && <p className="wallet-error">{error}</p>}
          <button className="walletconnect-cancel" type="button" onClick={() => { setShowPairing(false); clearUri(); }}>Cancel</button>
        </div>
      </div>}
    </>
  );
}
