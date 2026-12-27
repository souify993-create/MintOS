drop policy if exists "Wallet-submitted launch records" on public.tokens;
revoke all on table public.tokens from anon, authenticated;
grant select on table public.tokens to anon, authenticated;
