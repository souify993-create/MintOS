create table if not exists public.tokens (
 id uuid primary key default gen_random_uuid(),
 mint_address text not null unique,
 name text not null,
 symbol text not null,
 description text,
 logo_url text,
 total_supply numeric not null,
 creator_address text not null,
 metadata_uri text,
 raydium_pool_address text,
 market_cap_sol numeric not null default 0,
 volume_24h numeric not null default 0,
 creation_signature text not null unique,
 is_live boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.tokens enable row level security;
grant select on public.tokens to anon, authenticated;
create policy "Public can view launched tokens" on public.tokens for select to anon, authenticated using (true);
grant insert on public.tokens to anon, authenticated;
create policy "Wallet-submitted launch records" on public.tokens for insert to anon, authenticated with check (
 length(mint_address) between 32 and 44 and length(creator_address) between 32 and 44 and creation_signature <> '' and total_supply > 0
);
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('token-images','token-images',true,5242880,array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "MintOS public token image uploads" on storage.objects;
create policy "Public read token images" on storage.objects for select to anon, authenticated using (bucket_id='token-images');
create policy "Public upload token images" on storage.objects for insert to anon, authenticated with check (bucket_id='token-images');
