-- Allow simple Solana SPL launches to be listed after the wallet confirms creation.
-- This keeps Base indexer writes unchanged.
create policy "Public can register Solana launches"
on public.tokens for insert
to anon, authenticated
with check (
  chain_key = 'solana'
  and chain_id = 101
  and decimals = 9
  and status = 'active'
  and is_listed = true
);

grant insert on public.tokens to anon, authenticated;
