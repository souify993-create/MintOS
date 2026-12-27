"use client";

import { useEffect, useMemo, useState } from "react";
import { formatUnits, isAddress, parseEther, parseUnits } from "viem";
import { useAccount, useBalance, useChainId, useReadContract, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { LoaderCircle } from "lucide-react";
import { MINTOS_CURVE_VAULT_ABI, MINTOS_ERC20_TRADE_ABI } from "@/lib/abis/mintos-curve-vault";

const CHAIN_ID = 84532;
type Props = { vaultAddress: string | null; tokenAddress: string; tokenSymbol: string; tokenDecimals: number };

function parseEth(value: string) {
  try { return value.trim() ? parseEther(value.trim()) : 0n; } catch { return null; }
}
function parseToken(value: string, decimals: number) {
  try { return value.trim() ? parseUnits(value.trim(), decimals) : 0n; } catch { return null; }
}
function display(value: bigint | undefined, decimals: number, digits = 5) {
  if (value === undefined) return "—";
  const n = Number(formatUnits(value, decimals));
  return Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: digits }) : "—";
}

export function CurveTradePanel({ vaultAddress, tokenAddress, tokenSymbol, tokenDecimals }: Props) {
  const [buyAmount, setBuyAmount] = useState("0.01");
  const [sellAmount, setSellAmount] = useState("");
  const [slippage, setSlippage] = useState("1");
  const [customSlippage, setCustomSlippage] = useState(false);
  const [action, setAction] = useState<"buy" | "approve" | "sell" | null>(null);
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const ethBalanceQuery = useBalance({ address, chainId: CHAIN_ID, query: { enabled: Boolean(address && chainId === CHAIN_ID), refetchInterval: 15000 } });
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed, error: receiptError } = useWaitForTransactionReceipt({ hash });

  const validVault = Boolean(vaultAddress && isAddress(vaultAddress));
  const validToken = isAddress(tokenAddress);
  const vault = validVault ? vaultAddress as `0x${string}` : undefined;
  const token = validToken ? tokenAddress as `0x${string}` : undefined;
  const buyWei = useMemo(() => parseEth(buyAmount), [buyAmount]);
  const sellRaw = useMemo(() => parseToken(sellAmount, tokenDecimals), [sellAmount, tokenDecimals]);
  const canRead = Boolean(vault && token);
  const buyQuery = useReadContract({
    address: vault, abi: MINTOS_CURVE_VAULT_ABI, functionName: "quoteBuy",
    args: [buyWei ?? 0n], chainId: CHAIN_ID,
    query: { enabled: Boolean(canRead && buyWei !== null && buyWei > 0n) }
  });
  const sellQuery = useReadContract({
    address: vault, abi: MINTOS_CURVE_VAULT_ABI, functionName: "quoteSell",
    args: [sellRaw ?? 0n], chainId: CHAIN_ID,
    query: { enabled: Boolean(canRead && sellRaw !== null && sellRaw > 0n) }
  });
  const allowanceQuery = useReadContract({
    address: token, abi: MINTOS_ERC20_TRADE_ABI, functionName: "allowance",
    args: [address!, vault!], chainId: CHAIN_ID,
    query: { enabled: Boolean(address && token && vault && chainId === CHAIN_ID) }
  });
  const balanceQuery = useReadContract({
    address: token, abi: MINTOS_ERC20_TRADE_ABI, functionName: "balanceOf",
    args: [address!], chainId: CHAIN_ID,
    query: { enabled: Boolean(address && token && chainId === CHAIN_ID), refetchInterval: 15000 }
  });
  const graduatedQuery = useReadContract({
    address: vault, abi: MINTOS_CURVE_VAULT_ABI, functionName: "graduated",
    chainId: CHAIN_ID, query: { enabled: Boolean(canRead) }
  });
  const wrongNetwork = isConnected && chainId !== CHAIN_ID;
  const needsApproval = sellRaw !== null && sellRaw > 0n && (allowanceQuery.data ?? 0n) < sellRaw;
  const hasSellBalance = sellRaw !== null && sellRaw > 0n && (balanceQuery.data ?? 0n) >= sellRaw;
  const busy = isPending || isConfirming;
  const slippageBps = Number(slippage) * 100;
  const validSlippage = Number.isFinite(slippageBps) && slippageBps >= 10 && slippageBps <= 1000;
  const minTokensOut = buyQuery.data && validSlippage ? buyQuery.data[2] * BigInt(Math.floor(10000 - slippageBps)) / 10000n : 0n;
  const minEthOut = sellQuery.data && validSlippage ? sellQuery.data[2] * BigInt(Math.floor(10000 - slippageBps)) / 10000n : 0n;

  useEffect(() => {
    if (isConfirmed) {
      void allowanceQuery.refetch();
      void balanceQuery.refetch();
      void buyQuery.refetch();
      void sellQuery.refetch();
    }
  }, [isConfirmed, allowanceQuery.refetch, balanceQuery.refetch, buyQuery.refetch, sellQuery.refetch]);

  function beginBuy() {
    if (!vault || !buyWei || buyWei <= 0n || !isConnected || wrongNetwork || busy) return;
    if (!validSlippage || !buyQuery.data) return;
    reset(); setAction("buy");
    writeContract({ address: vault, abi: MINTOS_CURVE_VAULT_ABI, functionName: "buy", args: [minTokensOut], value: buyWei, chainId: CHAIN_ID });
  }
  function beginSell() {
    if (!vault || !token || !sellRaw || sellRaw <= 0n || !isConnected || wrongNetwork || busy || !hasSellBalance || !validSlippage || !sellQuery.data) return;
    reset();
    if (needsApproval) {
      setAction("approve");
      writeContract({ address: token, abi: MINTOS_ERC20_TRADE_ABI, functionName: "approve", args: [vault, sellRaw], chainId: CHAIN_ID });
    } else {
      setAction("sell");
      writeContract({ address: vault, abi: MINTOS_CURVE_VAULT_ABI, functionName: "sell", args: [sellRaw, minEthOut], chainId: CHAIN_ID });
    }
  }

  if (!validVault || !validToken) {
    return <section className="curve-trade-panel"><div className="token-panel-heading"><h2>Trade {tokenSymbol}</h2><span>NOT READY</span></div><p className="curve-trade-muted">Trading is unavailable because this listing has no valid indexed curve vault yet.</p></section>;
  }

  return (
    <section className="curve-trade-panel">
      <div className="token-panel-heading"><h2>Trade {tokenSymbol}</h2><span>BASE SEPOLIA TESTNET</span></div>
      <p className="curve-trade-muted">Testnet only: use test ETH, not real ETH. Trades are real wallet-approved transactions on Base Sepolia; your wallet also pays the network gas fee.</p>
      {graduatedQuery.data ? <p className="curve-trade-notice">This curve has graduated. Trading on the curve is closed.</p> : null}
      {wrongNetwork ? <button className="primary-button curve-trade-network" type="button" onClick={() => switchChain({ chainId: CHAIN_ID })} disabled={isSwitching}>{isSwitching ? "Switching…" : "Switch to Base Sepolia"}</button> : null}
      {isConnected ? <div className="curve-wallet-balances"><div><span>YOUR ETH BALANCE</span><strong>{wrongNetwork ? "Switch network" : ethBalanceQuery.data?.formatted ? Number(ethBalanceQuery.data.formatted).toLocaleString(undefined, { maximumFractionDigits: 5 }) + " ETH" : "Loading…"}</strong></div><div><span>YOUR {tokenSymbol} BALANCE</span><strong>{wrongNetwork ? "Switch network" : display(balanceQuery.data, tokenDecimals, 4) + " " + tokenSymbol}</strong></div></div> : null}
      <div className="slippage-control">
        <div className="slippage-heading"><label>Slippage tolerance</label><span>{validSlippage ? slippage + "%" : "Check value"}</span></div>
        <div className="slippage-options">
          {["0.5", "1", "2", "5"].map(value => <button key={value} type="button" className={!customSlippage && slippage === value ? "selected" : ""} onClick={() => { setSlippage(value); setCustomSlippage(false); }}>{value}%</button>)}
          <button type="button" className={customSlippage ? "selected" : ""} onClick={() => setCustomSlippage(true)}>Custom</button>
        </div>
        {customSlippage ? <div className="slippage-custom-wrap"><input inputMode="decimal" value={slippage} onChange={e => setSlippage(e.target.value)} aria-label="Custom slippage percentage" placeholder="Enter %" /><span>%</span></div> : null}
      </div>
      {!validSlippage ? <p className="curve-trade-error">Enter slippage from 0.1% to 10%.</p> : null}
      <div className="curve-trade-grid">
        <div className="curve-trade-side">
          <label>Buy with ETH<input inputMode="decimal" value={buyAmount} onChange={e => setBuyAmount(e.target.value)} placeholder="0.01" /></label>
          <div className="curve-trade-quote"><span>Estimated tokens</span><strong>{buyQuery.data ? display(buyQuery.data[2], tokenDecimals, 2) + " " + tokenSymbol : "—"}</strong></div>
          <div className="curve-trade-quote"><span>Platform fee (1%)</span><strong>{buyQuery.data ? display(buyQuery.data[0], 18, 6) + " ETH" : "—"}</strong></div>
          <div className="curve-trade-quote"><span>Minimum tokens (after slippage)</span><strong>{buyQuery.data && validSlippage ? display(minTokensOut, tokenDecimals, 2) + " " + tokenSymbol : "—"}</strong></div>
          <button className="primary-button" type="button" onClick={beginBuy} disabled={!isConnected || wrongNetwork || busy || graduatedQuery.data === true || !buyQuery.data || !validSlippage || Boolean(buyQuery.error)}>{isPending && action === "buy" ? "Confirm in wallet…" : isConfirming && action === "buy" ? "Buying…" : "Buy"}</button>
        </div>
        <div className="curve-trade-side">
          <label>Sell {tokenSymbol}<input inputMode="decimal" value={sellAmount} onChange={e => setSellAmount(e.target.value)} placeholder="Token amount" /></label>
          <div className="curve-trade-quote"><span>Estimated ETH</span><strong>{sellQuery.data ? display(sellQuery.data[2], 18, 6) + " ETH" : "—"}</strong></div>
          <div className="curve-trade-quote"><span>Platform fee (1%)</span><strong>{sellQuery.data ? display(sellQuery.data[1], 18, 6) + " ETH" : "—"}</strong></div>
          <div className="curve-trade-quote"><span>Minimum ETH (after slippage)</span><strong>{sellQuery.data && validSlippage ? display(minEthOut, 18, 6) + " ETH" : "—"}</strong></div>
          <button className="primary-button" type="button" onClick={beginSell} disabled={!isConnected || wrongNetwork || busy || graduatedQuery.data === true || !sellQuery.data || !hasSellBalance || !validSlippage || Boolean(sellQuery.error)}>{isPending && action === "approve" ? "Confirm approval…" : isPending && action === "sell" ? "Confirm sale…" : isConfirming && action === "approve" ? "Approving…" : isConfirming && action === "sell" ? "Selling…" : needsApproval ? "Approve tokens" : "Sell"}</button>
          
        </div>
      </div>
      {!isConnected ? <p className="curve-trade-muted">Connect your wallet to buy or sell. A quote preview is read-only.</p> : null}
      {isConnected && !wrongNetwork && !graduatedQuery.data ? <p className="curve-trade-muted">Quotes update from the vault&apos;s current on-chain reserves. Selling requires a one-time token approval for the amount entered.</p> : null}
      {hash ? <div className={`curve-trade-tx ${receiptError ? "failed" : isConfirmed ? "confirmed" : ""}`} role="status"><strong>{receiptError ? "Transaction failed" : isConfirmed ? action === "approve" ? "Approval confirmed" : "Transaction confirmed" : isConfirming ? "Submitted · waiting for network confirmation" : "Transaction submitted"}</strong> · <a href={`https://sepolia.basescan.org/tx/${hash}`} target="_blank" rel="noreferrer">View transaction on BaseScan ↗</a>{action === "approve" && isConfirmed ? <p>Approval complete. Press Sell again to submit your sale.</p> : null}{receiptError ? <p>{receiptError.message.slice(0, 180)}</p> : null}</div> : null}
      {(error || buyQuery.error || sellQuery.error) ? <p className="curve-trade-error">{error?.message?.slice(0, 180) || "The quote is unavailable for this amount or the curve is closed."}</p> : null}
      {busy ? <p className="curve-trade-muted"><LoaderCircle className="spin-icon" size={14}/> {isPending ? "Confirm this transaction in your wallet…" : "Waiting for Base Sepolia to confirm…"}</p> : null}
    </section>
  );
}
