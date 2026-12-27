import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.89.0";
import nacl from "npm:tweetnacl@1.0.3";
import bs58 from "npm:bs58@6.0.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const body = await request.json();
    const { mint_address, name, symbol, description, logo_url, total_supply, creator_address, metadata_uri, creation_signature, message, wallet_signature } = body;
    if (![mint_address, name, symbol, creator_address, metadata_uri, creation_signature, message, wallet_signature].every(v => typeof v === "string" && v.length > 0)) {
      return json({ error: "Missing required launch details." }, 400);
    }
    const expected = `MintOS token registration\nmint:${mint_address}\ncreator:${creator_address}\ntx:${creation_signature}`;
    if (message !== expected) return json({ error: "Invalid wallet authorization message." }, 400);

    const publicKey = bs58.decode(creator_address);
    const signature = Uint8Array.from(atob(wallet_signature), c => c.charCodeAt(0));
    if (!nacl.sign.detached.verify(new TextEncoder().encode(message), signature, publicKey)) {
      return json({ error: "Wallet signature verification failed." }, 401);
    }

    const rpc = Deno.env.get("SOLANA_RPC_URL") || "https://api.mainnet-beta.solana.com";
    const txResponse = await fetch(rpc, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: [creation_signature, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }] }),
    });
    if (!txResponse.ok) return json({ error: "Could not verify the Solana transaction." }, 502);
    const txPayload = await txResponse.json();
    const tx = txPayload.result;
    if (!tx || tx.meta?.err) return json({ error: "The token creation transaction is not confirmed successfully." }, 400);
    const keys = tx.transaction?.message?.accountKeys || [];
    const addresses = keys.map((k: any) => typeof k === "string" ? k : k.pubkey);
    const instructions = tx.transaction?.message?.instructions || [];
    const createdMint = instructions.some((ix: any) => ix.program === "system" && ix.parsed?.type === "createAccount" && ix.parsed?.info?.newAccount === mint_address);
    const initializedMint = instructions.some((ix: any) => ix.program === "spl-token" && ix.parsed?.type === "initializeMint" && ix.parsed?.info?.mint === mint_address);
    if (!addresses.includes(creator_address) || !addresses.includes("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA") || !createdMint || !initializedMint) {
      return json({ error: "The submitted transaction is not the verified SPL token mint creation." }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) return json({ error: "Server database configuration is missing." }, 500);
    const supabase = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.from("tokens").insert({
      mint_address, name, symbol, description: description || "", logo_url: logo_url || null,
      total_supply, creator_address, metadata_uri, creation_signature,
    }).select("id,mint_address,name,symbol,created_at").single();
    if (error) {
      if (error.code === "23505") return json({ error: "This token is already registered." }, 409);
      throw error;
    }
    return json({ ok: true, token: data });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Token registration failed." }, 500);
  }
});