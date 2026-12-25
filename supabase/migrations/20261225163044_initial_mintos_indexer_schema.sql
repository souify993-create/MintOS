create extension if not exists pgcrypto;

create table public.profiles (
  wallet_address text primary key check (wallet_address = lower(wallet_address)),
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tokens (
  id uuid primary key default gen_random_uuid(),
  chain_key text not null check (chain_key in ('base', 'bnb', 'solana')),
  chain_id bigint,
  token_address text not null,
  creator_address text not null,
  name text not null,
  symbol text not null,
  description text,
  image_url text,
  decimals smallint not null default 18 check (decimals between 0 and 18),
  total_supply_raw numeric(78,0) not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'hidden', 'graduating', 'graduated', 'failed')),
  is_listed boolean not null default true,
  creation_tx_hash text,
  launch_block bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (chain_key, token_address)
);

create index tokens_discovery_idx on public.tokens (chain_key, status, is_listed, created_at desc);
create index tokens_creator_idx on public.tokens (creator_address, created_at desc);
create index tokens_symbol_search_idx on public.tokens using gin (to_tsvector('simple', name || ' ' || symbol));

create table public.trades (
  id uuid primary key default gen_random_uuid(),
  token_id uuid not null references public.tokens(id) on delete cascade,
  chain_key text not null check (chain_key in ('base', 'bnb', 'solana')),
  tx_hash text not null,
  event_index integer not null default 0,
  trader_address text not null,
  side text not null check (side in ('buy', 'sell')),
  amount_in_raw numeric(78,0) not null,
  token_amount_raw numeric(78,0) not null,
  fee_amount_raw numeric(78,0) not null default 0,
  native_symbol text not null,
  block_number bigint not null,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (chain_key, tx_hash, event_index)
);

create index trades_token_time_idx on public.trades (token_id, occurred_at desc);
create index trades_trader_idx on public.trades (trader_address, occurred_at desc);

create table public.token_stats (
  token_id uuid primary key references public.tokens(id) on delete cascade,
  price_native numeric(38,18),
  market_cap_native numeric(38,18),
  volume_1h_native numeric(38,18) not null default 0,
  volume_24h_native numeric(38,18) not null default 0,
  unique_traders_24h integer not null default 0,
  trades_24h integer not null default 0,
  graduation_progress numeric(7,4) not null default 0 check (graduation_progress between 0 and 100),
  updated_at timestamptz not null default now()
);

create table public.chain_indexer_cursors (
  chain_key text primary key check (chain_key in ('base', 'bnb', 'solana')),
  last_processed_height bigint not null default 0,
  updated_at timestamptz not null default now()
);

create table public.admin_wallets (
  chain_key text not null check (chain_key in ('base', 'bnb', 'solana')),
  wallet_address text not null,
  role text not null default 'moderator' check (role in ('moderator', 'admin')),
  created_at timestamptz not null default now(),
  primary key (chain_key, wallet_address)
);

alter table public.profiles enable row level security;
alter table public.tokens enable row level security;
alter table public.trades enable row level security;
alter table public.token_stats enable row level security;
alter table public.chain_indexer_cursors enable row level security;
alter table public.admin_wallets enable row level security;

create policy "Public can read creator profiles" on public.profiles
  for select to anon, authenticated using (true);

create policy "Public can read visible token listings" on public.tokens
  for select to anon, authenticated
  using (is_listed = true and status in ('active', 'graduating', 'graduated'));

create policy "Public can read trades for visible tokens" on public.trades
  for select to anon, authenticated
  using (exists (
    select 1 from public.tokens t
    where t.id = trades.token_id
      and t.is_listed = true
      and t.status in ('active', 'graduating', 'graduated')
  ));

create policy "Public can read stats for visible tokens" on public.token_stats
  for select to anon, authenticated
  using (exists (
    select 1 from public.tokens t
    where t.id = token_stats.token_id
      and t.is_listed = true
      and t.status in ('active', 'graduating', 'graduated')
  ));

grant select on public.profiles, public.tokens, public.trades, public.token_stats to anon, authenticated;
