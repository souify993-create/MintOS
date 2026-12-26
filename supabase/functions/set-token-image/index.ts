import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.89.0";
import { isAddress, verifyMessage } from "npm:viem@2.58.15";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return Response.json({ error: "Method not allowed." }, { status: 405, headers: corsHeaders });

  try {
    const { tokenAddress, creatorAddress, imageUrl, signature } = await request.json();
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) throw new Error("Server storage credentials are not configured.");
    if (!isAddress(tokenAddress) || !isAddress(creatorAddress) || typeof imageUrl !== "string" || typeof signature !== "string") {
      return Response.json({ error: "Invalid token image request." }, { status: 400, headers: corsHeaders });
    }

    const publicPrefix = supabaseUrl.replace(/\/$/, "") + "/storage/v1/object/public/token-images/" + tokenAddress.toLowerCase() + "/";
    if (!imageUrl.startsWith(publicPrefix)) return Response.json({ error: "Image must be stored in this token's MintOS image folder." }, { status: 400, headers: corsHeaders });

    const message = "MintOS token image authorization\nToken: " + tokenAddress.toLowerCase() + "\nCreator: " + creatorAddress.toLowerCase() + "\nImage: " + imageUrl;
    const validSignature = await verifyMessage({ address: creatorAddress, message, signature: signature as `0x${string}` });
    if (!validSignature) return Response.json({ error: "Wallet signature could not be verified." }, { status: 401, headers: corsHeaders });

    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: token, error: readError } = await supabase.from("tokens")
      .select("id,creator_address").eq("chain_key", "base").eq("token_address", tokenAddress.toLowerCase()).maybeSingle();
    if (readError) throw readError;
    if (!token || token.creator_address.toLowerCase() !== creatorAddress.toLowerCase()) {
      return Response.json({ error: "Connected wallet is not the token creator." }, { status: 403, headers: corsHeaders });
    }

    const { error: updateError } = await supabase.from("tokens").update({ image_url: imageUrl }).eq("id", token.id);
    if (updateError) throw updateError;
    return Response.json({ ok: true, imageUrl }, { headers: corsHeaders });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not save token image." }, { status: 500, headers: corsHeaders });
  }
});
