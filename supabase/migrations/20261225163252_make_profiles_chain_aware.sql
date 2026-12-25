alter table public.profiles
  drop constraint profiles_pkey;

alter table public.profiles
  add column chain_key text not null default 'base'
  check (chain_key in ('base', 'bnb', 'solana'));

alter table public.profiles
  add primary key (chain_key, wallet_address);

create index profiles_wallet_lookup_idx
  on public.profiles (wallet_address, chain_key);
