"use client";

import { useState, type FormEvent } from "react";
import { isAddress } from "viem";
import {
  useAccount,
  useChainId,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract
} from "wagmi";
import { ArrowUpRight, CheckCircle2, LoaderCircle, ShieldAlert } from "lucide-react";
import { MINTOS_FACTORY_ABI, MINTOS_FACTORY_CHAIN_ID } from "@/lib/abis/mintos-factory";

type CreateTokenFormProps = {
  factoryAddress?: string;
};

function friendlyTransactionError(message?: string) {
  const value = message?.toLowerCase() ?? "";
  if (value.includes("user rejected") || value.includes("user denied")) {
    return "You cancelled the transaction in your wallet.";
  }
  if (value.includes("insufficient funds")) {
    return "Your wallet does not have enough testnet ETH to pay gas.";
  }
  if (value.includes("chain") || value.includes("network")) {
    return "Your wallet is on the wrong network. Switch to Base Sepolia and try again.";
  }
  if (value.includes("reverted") || value.includes("execution")) {
    return "The transaction was rejected by the contract. Check the token details and try again.";
  }
  return "The transaction could not be completed. Check your wallet and network, then try again.";
}

export function CreateTokenForm({ factoryAddress }: CreateTokenFormProps) {
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const {
    writeContract,
    data: hash,
    isPending,
    error,
    reset
  } = useWriteContract();
  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    error: receiptError
  } = useWaitForTransactionReceipt({ hash });

  const configuredAddress = Boolean(factoryAddress && isAddress(factoryAddress));
  const nameBytes = new TextEncoder().encode(name.trim()).length;
  const symbolBytes = new TextEncoder().encode(symbol.trim()).length;
  const valid = nameBytes > 0 && nameBytes <= 32 && symbolBytes > 0 && symbolBytes <= 12;
  const wrongNetwork = isConnected && chainId !== MINTOS_FACTORY_CHAIN_ID;
  const canSubmit = configuredAddress && isConnected && !wrongNetwork && valid && !isPending && !isConfirming;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || !factoryAddress) return;
    reset();
    writeContract({
      address: factoryAddress as `0x${string}`,
      abi: MINTOS_FACTORY_ABI,
      functionName: "createToken",
      args: [name.trim(), symbol.trim()],
      chainId: MINTOS_FACTORY_CHAIN_ID
    });
  }

  return (
    <div className="create-token-panel">
      <div className="create-token-panel-head">
        <div>
          <span className="eyebrow">CREATE ON BASE SEPOLIA</span>
          <h3>Give your idea a token.</h3>
          <p>Fixed supply of 1 billion. No presale or creator allocation.</p>
        </div>
        <span className="testnet-tag">TESTNET</span>
      </div>

      {!configuredAddress ? (
        <div className="factory-notice"><ShieldAlert size={17} /><span>The factory contract is not deployed/configured yet. Token creation will activate after the Base Sepolia deployment is verified.</span></div>
      ) : (
        <form className="create-token-form" onSubmit={submit}>
          <label>
            <span>Token name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={32} placeholder="e.g. MintOS Community" required />
            <small>{nameBytes}/32 bytes</small>
          </label>
          <label>
            <span>Symbol</span>
            <input value={symbol} onChange={(event) => setSymbol(event.target.value)} maxLength={12} placeholder="e.g. MINT" required />
            <small>{symbolBytes}/12 bytes</small>
          </label>
          {wrongNetwork ? (
            <button className="primary-button create-token-submit" type="button" onClick={() => switchChain({ chainId: MINTOS_FACTORY_CHAIN_ID })} disabled={isSwitching}>
              {isSwitching ? "Switching network…" : "Switch to Base Sepolia"}
            </button>
          ) : (
            <button className="primary-button create-token-submit" type="submit" disabled={!canSubmit}>
              {isPending ? "Confirm in wallet…" : isConfirming ? "Waiting for confirmation…" : "Create token"}
              {isPending || isConfirming ? <LoaderCircle className="spin-icon" size={16} /> : <ArrowUpRight size={16} />}
            </button>
          )}
        </form>
      )}

      {!isConnected && configuredAddress && <p className="create-token-hint">Connect your wallet to create a token.</p>}
      {hash && <div className="create-token-result"><span>{isConfirmed ? <CheckCircle2 size={16} /> : <LoaderCircle size={16} className="spin-icon" />}{isConfirmed ? "Transaction confirmed" : "Transaction submitted"}</span><a href={`https://sepolia.basescan.org/tx/${hash}`} target="_blank" rel="noreferrer">View transaction <ArrowUpRight size={13} /></a></div>}
      {(error || receiptError) && <p className="create-token-error">{friendlyTransactionError((error || receiptError)?.message)}</p>}
      <p className="create-token-footnote">MintOS charges no creation fee. You pay Base Sepolia testnet gas only. After a verified Base Sepolia deployment, each launch receives its own bonding-curve vault for testnet trading.</p>
    </div>
  );
}
