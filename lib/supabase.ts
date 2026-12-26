import { createBrowserClient } from "@supabase/ssr";

// These are public client settings only. RLS protects database access;
// never place a service-role or secret key in this file.
const DEFAULT_SUPABASE_URL = "https://vxyxmlcpgerstiznwsrz.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_z7V0hmQbgg1fXk4zV0v0IA_Kd5mYXSY";

export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? DEFAULT_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    DEFAULT_SUPABASE_PUBLISHABLE_KEY;

  return createBrowserClient(url, key);
}
