import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAddress, verifyMessage } from "viem";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      tokenAddress?: string; creatorAddress?: string; imageUrl?: string; signature?: `0x${string}`;
    };
    const tokenAddress = body.tokenAddress ?? "";
    const creatorAddress = body.creatorAddress ?? "";
    const imageUrl = body.imageUrl ?? "";
    const signature = body.signature;
    const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) return NextResponse.json({ error: "Image linking is not configured on the server yet." }, { status: 503 });
    if (!isAddress(tokenAddress) || !isAddress(creatorAddress) || !signature || typeof imageUrl !== "string") {
      return NextResponse.json({ error: "Invalid token image request." }, { status: 400 });
    }
    const publicPrefix = supabaseUrl.replace(/\/$/, "") + "/storage/v1/object/public/token-images/";
    if (!imageUrl.startsWith(publicPrefix + tokenAddress.toLowerCase() + "/")) return NextResponse.json({ error: "Image must be stored in this token’s MintOS image folder." }, { status: 400 });
    const message = `MintOS token image authorization\nToken: ${tokenAddress.toLowerCase()}\nCreator: ${creatorAddress.toLowerCase()}\nImage: ${imageUrl}`;
    const validSignature = await verifyMessage({ address: creatorAddress, message, signature });
    if (!validSignature) return NextResponse.json({ error: "Wallet signature could not be verified." }, { status: 401 });

    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: token, error: readError } = await supabase.from("tokens")
      .select("id,creator_address").eq("chain_key", "base").eq("token_address", tokenAddress.toLowerCase()).maybeSingle();
    if (readError) throw readError;
    if (!token || token.creator_address.toLowerCase() !== creatorAddress.toLowerCase()) {
      return NextResponse.json({ error: "Connected wallet is not the token creator." }, { status: 403 });
    }
    const { error: updateError } = await supabase.from("tokens").update({ image_url: imageUrl }).eq("id", token.id);
    if (updateError) throw updateError;
    return NextResponse.json({ ok: true, imageUrl });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save token image." }, { status: 500 });
  }
}
