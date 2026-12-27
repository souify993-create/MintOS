alter table public.tokens
  add column if not exists raydium_pool_address text,
  add column if not exists market_cap_sol numeric not null default 0,
  add column if not exists volume_24h numeric not null default 0;
