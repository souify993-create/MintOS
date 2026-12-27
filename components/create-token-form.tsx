"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { decodeEventLog, isAddress } from "viem";
import {
  useAccount,
  useChainId,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
  useSignMessage
} from "wagmi";
import { ArrowUpRight, CheckCircle2, LoaderCircle, ShieldAlert } from "lucide-react";
import { MINTOS_FACTORY_ABI, MINTOS_FACTORY_CHAIN_ID } from "@/lib/abis/mintos-factory";
import { createSupabaseBrowserClient } from "@/lib/supabase";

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
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageStatus, setImageStatus] = useState("");
  const [createdTokenAddress, setCreatedTokenAddress] = useState<string | null>(null);
  const imageHandled = useRef<string | null>(null);
  const { address, isConnected } = useAccount();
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
    error: receiptError,
    data: receipt
  } = useWaitForTransactionReceipt({ hash });

  const { signMessageAsync } = useSignMessage();

  useEffect(() => {
    if (!isConfirmed || !receipt) return;
    try {
      const creationLog = receipt.logs.find((log) => {
        try {
          decodeEventLog({ abi: MINTOS_FACTORY_ABI, eventName: "TokenCreated", topics: log.topics, data: log.data });
          return true;
        } catch {
          return false;
        }
      });
      if (!creationLog) throw new Error("TokenCreated event was not found.");
      const decoded = decodeEventLog({
        abi: MINTOS_FACTORY_ABI,
        eventName: "TokenCreated",
        topics: creationLog.topics,
        data: creationLog.data
      });
      setCreatedTokenAddress(decoded.args.token);
    } catch {
      setCreatedTokenAddress(null);
    }
  }, [isConfirmed, receipt]);

  const configuredAddress = Boolean(factoryAddress && isAddress(factoryAddress));
  const nameBytes = new TextEncoder().encode(name.trim()).length;
  const symbolBytes = new TextEncoder().encode(symbol.trim()).length;
  const valid = nameBytes > 0 && nameBytes <= 32 && symbolBytes > 0 && symbolBytes <= 12;
  const wrongNetwork = isConnected && chainId !== MINTOS_FACTORY_CHAIN_ID;
  const canSubmit = configuredAddress && isConnected && !wrongNetwork && valid && !isPending && !isConfirming;

  useEffect(() => {
    if (!isConfirmed || !hash || !receipt || !imageFile || !address || imageHandled.current === hash) return;
    imageHandled.current = hash;
    let active = true;
    const saveImage = async () => {
      try {
        setImageStatus("Confirming token image with your wallet…");
        const creationLog = receipt.logs.find((log) => {
          try { decodeEventLog({ abi: MINTOS_FACTORY_ABI, eventName: "TokenCreated", topics: log.topics, data: log.data }); return true; }
          catch { return false; }
        });
        if (!creationLog) throw new Error("Token creation event was not found in the confirmed transaction.");
        const decoded = decodeEventLog({ abi: MINTOS_FACTORY_ABI, eventName: "TokenCreated", topics: creationLog.topics, data: creationLog.data });
        const tokenAddress = decoded.args.token;
        const creatorAddress = decoded.args.creator;
        if (creatorAddress.toLowerCase() !== address.toLowerCase()) throw new Error("Reconnect the wallet that created this token before attaching its image.");
        const extension = imageFile.type === "image/png" ? "png" : imageFile.type === "image/webp" ? "webp" : "jpg";
        const path = tokenAddress.toLowerCase() + "/" + crypto.randomUUID() + "." + extension;
        const supabase = createSupabaseBrowserClient();
        if (!supabase) throw new Error("Image storage is not configured.");
        setImageStatus("Uploading token image…");
        const { error: uploadError } = await supabase.storage.from("token-images").upload(path, imageFile, {
          cacheControl: "31536000", contentType: imageFile.type, upsert: false
        });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from("token-images").getPublicUrl(path);
        const imageUrl = data.publicUrl;
        const message = "MintOS token image authorization\nToken: " + tokenAddress.toLowerCase() + "\nCreator: " + creatorAddress.toLowerCase() + "\nImage: " + imageUrl;
        const signature = await signMessageAsync({ message });
        setImageStatus("Saving image to the token listing…");
        const { error: linkError } = await supabase.functions.invoke("set-token-image", {
          body: { tokenAddress, creatorAddress, imageUrl, signature }
        });
        if (linkError) throw linkError;
        if (active) setImageStatus("Token image saved successfully.");
      } catch (uploadError) {
        if (active) setImageStatus(uploadError instanceof Error ? uploadError.message : "Token image upload failed.");
      }
    };
    void saveImage();
    return () => { active = false; };
  }, [isConfirmed, hash, receipt, imageFile, address, signMessageAsync]);

  function selectImage(file?: File) {
    imageHandled.current = null;
    if (!file) { setImageFile(null); setImagePreview(null); return; }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setImageStatus("Choose a PNG, JPG or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setImageStatus("Image must be 2 MB or smaller.");
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setImageStatus("Image ready. It will be uploaded after the token is confirmed.");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || !factoryAddress) return;
    reset();
    setCreatedTokenAddress(null);
    setImageStatus("");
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
          <div className="token-image-field">
            <label htmlFor="mintos-token-image">Token image</label>
            <label className="token-image-drop" htmlFor="mintos-token-image">
              <span className="token-image-preview" style={imagePreview ? { backgroundImage: "url(" + imagePreview + ")" } : undefined}>{imagePreview ? null : "+"}</span>
              <span><strong>{imageFile ? imageFile.name : "Upload token image"}</strong><small>PNG, JPG or WebP · Max 2 MB</small></span>
            </label>
            <input id="mintos-token-image" className="token-image-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => selectImage(event.target.files?.[0])} />
          </div>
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
      {imageStatus ? <p className="token-image-status" role="status">{imageStatus}</p> : null}
      {hash && <div className="create-token-result"><span>{isConfirmed ? <CheckCircle2 size={16} /> : <LoaderCircle size={16} className="spin-icon" />}{isConfirmed ? "Transaction confirmed" : "Transaction submitted"}</span><a href={`https://sepolia.basescan.org/tx/${hash}`} target="_blank" rel="noreferrer">View transaction <ArrowUpRight size={13} /></a></div>}
      {createdTokenAddress && <div className="create-token-result"><span>Token · {createdTokenAddress.slice(0, 8)}…{createdTokenAddress.slice(-6)}</span><a href={`https://sepolia.basescan.org/token/${createdTokenAddress}`} target="_blank" rel="noreferrer">View token <ArrowUpRight size={13} /></a></div>}
      {isConfirmed && createdTokenAddress && <p className="token-image-status" role="status">The token is confirmed on Base Sepolia. Its MintOS market listing appears after the indexer processes the confirmed event; refresh Markets if it is not visible yet.</p>}
      {(error || receiptError) && <p className="create-token-error">{friendlyTransactionError((error || receiptError)?.message)}</p>}
      <p className="create-token-footnote">MintOS charges no creation fee. You pay Base Sepolia testnet gas only. After a verified Base Sepolia deployment, each launch receives its own bonding-curve vault for testnet trading.</p>
    </div>
  );
}
