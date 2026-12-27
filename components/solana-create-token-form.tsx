"use client";

import { useState, type FormEvent } from "react";
import { Buffer } from "buffer";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js";
import { useTransactionSigner } from "@solana/connector";
import { ArrowUpRight, CheckCircle2, LoaderCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase";

const RPC = "https://api.mainnet-beta.solana.com";
const connection = new Connection(RPC, "confirmed");
const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const ASSOCIATED_TOKEN_PROGRAM = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const SUPPLY = 1_000_000_000n;
const DECIMALS = 9;
const RAW_SUPPLY = SUPPLY * 10n ** BigInt(DECIMALS);

type InjectedProvider = {
  publicKey?: PublicKey | null;
  connect: () => Promise<{ publicKey?: PublicKey } | void>;
  signAndSendTransaction: (transaction: Transaction) => Promise<{ signature: string } | string>;
};

function u64(value: bigint) {
  const bytes = new Uint8Array(8);
  let n = value;
  for (let i = 0; i < 8; i++) { bytes[i] = Number(n & 255n); n >>= 8n; }
  return bytes;
}

export function SolanaCreateTokenForm() {
  const { signer, address: connectedAddress } = useTransactionSigner();
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [signature, setSignature] = useState("");
  const [mintAddress, setMintAddress] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !symbol.trim() || busy) return;
    setBusy(true); setError(""); setStatus("Connect your Solana wallet…"); setSignature(""); setMintAddress("");
    try {
      let owner: PublicKey;
      let injectedProvider: InjectedProvider | undefined;
      if (signer && connectedAddress) {
        owner = new PublicKey(connectedAddress);
      } else {
        const walletWindow = window as unknown as { phantom?: { solana?: InjectedProvider }; solflare?: InjectedProvider; solana?: InjectedProvider };
        injectedProvider = walletWindow.phantom?.solana ?? walletWindow.solflare ?? walletWindow.solana;
        if (!injectedProvider) throw new Error("Connect a Solana wallet first. Use WalletConnect from Chrome or Safari, or open MintOS in your wallet browser.");
        const connected = await injectedProvider.connect();
        const publicKey = connected?.publicKey ?? injectedProvider.publicKey;
        if (!publicKey) throw new Error("Wallet address was not returned.");
        owner = publicKey;
      }

      const mint = Keypair.generate();
      const ata = PublicKey.findProgramAddressSync(
        [owner.toBuffer(), TOKEN_PROGRAM.toBuffer(), mint.publicKey.toBuffer()],
        ASSOCIATED_TOKEN_PROGRAM
      )[0];
      const rent = await connection.getMinimumBalanceForRentExemption(82);
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      const tx = new Transaction({ feePayer: owner, recentBlockhash: blockhash });
      tx.add(SystemProgram.createAccount({
        fromPubkey: owner, newAccountPubkey: mint.publicKey, lamports: rent, space: 82, programId: TOKEN_PROGRAM
      }));
      tx.add(new TransactionInstruction({
        programId: TOKEN_PROGRAM,
        keys: [{ pubkey: mint.publicKey, isSigner: false, isWritable: true }],
        data: Buffer.from([20, DECIMALS, ...owner.toBytes(), 0])
      }));
      tx.add(new TransactionInstruction({
        programId: ASSOCIATED_TOKEN_PROGRAM,
        keys: [
          { pubkey: owner, isSigner: true, isWritable: true },
          { pubkey: ata, isSigner: false, isWritable: true },
          { pubkey: owner, isSigner: false, isWritable: false },
          { pubkey: mint.publicKey, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          { pubkey: TOKEN_PROGRAM, isSigner: false, isWritable: false }
        ],
        data: Buffer.alloc(0)
      }));
      tx.add(new TransactionInstruction({
        programId: TOKEN_PROGRAM,
        keys: [
          { pubkey: mint.publicKey, isSigner: false, isWritable: true },
          { pubkey: ata, isSigner: false, isWritable: true },
          { pubkey: owner, isSigner: true, isWritable: false }
        ],
        data: Buffer.from([14, ...u64(RAW_SUPPLY), DECIMALS])
      }));
      tx.add(new TransactionInstruction({
        programId: TOKEN_PROGRAM,
        keys: [
          { pubkey: mint.publicKey, isSigner: false, isWritable: true },
          { pubkey: owner, isSigner: true, isWritable: false }
        ],
        data: Buffer.from([6, 0, 0])
      }));
      tx.partialSign(mint);
      setStatus("Approve token creation in your wallet…");
      const sent = signer
        ? await signer.signAndSendTransaction(tx)
        : await injectedProvider!.signAndSendTransaction(tx);
      const sig = typeof sent === "string" ? sent : sent.signature;
      setSignature(sig);
      setStatus("Waiting for Solana confirmation…");
      await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      setMintAddress(mint.publicKey.toBase58());
      setStatus("Token created. Adding it to the MintOS market…");
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        throw new Error("Token was created on Solana, but MintOS market storage is not configured. Keep the transaction signature so the listing can be recovered.");
      }
      const { error: saveError } = await supabase.from("tokens").insert({
        chain_key: "solana", chain_id: 101, token_address: mint.publicKey.toBase58(),
        creator_address: owner.toBase58(), name: name.trim(), symbol: symbol.trim(),
        decimals: DECIMALS, total_supply_raw: RAW_SUPPLY.toString(),
        status: "active", is_listed: true, creation_tx_hash: sig
      });
      if (saveError) throw new Error("Token was created on Solana, but market registration failed: " + saveError.message);
      setStatus("Successfully created and listed on Solana Mainnet.");
      setName(""); setSymbol("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Token creation failed.");
      setStatus("");
    } finally { setBusy(false); }
  }

  return <div className="create-token-panel">
    <div className="create-token-panel-head"><div><span className="eyebrow">CREATE ON SOLANA MAINNET</span><h3>Launch your SPL token.</h3><p>1 billion tokens · 9 decimals · no creation fee from MintOS.</p></div><span className="testnet-tag">MAINNET</span></div>
    <div className="solana-mainnet-notice" role="note">
      <strong>Real Solana Mainnet transaction</strong>
      <span>Your wallet pays the mint-account rent and network fee. The wallet confirmation screen shows the final amount before you approve. Only approve if the network and details are correct; confirmed token creation cannot be undone.</span>
    </div>
    <form className="create-token-form" onSubmit={submit}>
      <label><span>Token name</span><input value={name} onChange={e=>setName(e.target.value)} maxLength={32} placeholder="e.g. MintOS Community" required /></label>
      <label><span>Symbol</span><input value={symbol} onChange={e=>setSymbol(e.target.value.toUpperCase())} maxLength={10} placeholder="e.g. MINT" required /></label>
      <div className="neon-fixed-supply"><span>Total supply</span><strong>1,000,000,000</strong><small>FIXED SUPPLY · 9 DECIMALS</small></div>
      <button className="primary-button create-token-submit" type="submit" disabled={busy || !name.trim() || !symbol.trim()}>{busy ? "Creating token…" : "Create Solana token"}{busy ? <LoaderCircle className="spin-icon" size={16}/> : <ArrowUpRight size={16}/>}</button>
    </form>
    {status && <p className="token-image-status" role="status">{busy ? <LoaderCircle className="spin-icon" size={14}/> : <CheckCircle2 size={14}/>} {status}</p>}
    {error && <p className="create-token-error">{error}</p>}
    {mintAddress && <div className="create-token-result"><span>{mintAddress.slice(0,6)}…{mintAddress.slice(-6)}</span><a href={"https://explorer.solana.com/address/"+mintAddress} target="_blank" rel="noreferrer">View token <ArrowUpRight size={13}/></a></div>}
    {signature && <div className="create-token-result"><span>Transaction confirmed</span><a href={"https://explorer.solana.com/tx/"+signature} target="_blank" rel="noreferrer">View transaction <ArrowUpRight size={13}/></a></div>}
    <p className="create-token-footnote">Creates a standard SPL token and sends the full supply to the connected wallet. The name and symbol are saved in the MintOS listing; on-chain metadata, trading curves and automatic DEX listing are not included yet. Network rent and transaction fees are paid by your wallet.</p>
  </div>;
}
