drop policy if exists "Wallet-submitted launch records" on public.tokens;
revoke insert on public.tokens from anon, authenticated;
