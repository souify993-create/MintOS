-- Internal coordination and authorization tables must not be reachable through the public Data API.
-- RLS remains enabled as defense in depth; service-role backend jobs retain their privileged access.
revoke all privileges on table public.admin_wallets from public, anon, authenticated;
revoke all privileges on table public.chain_indexer_cursors from public, anon, authenticated;
