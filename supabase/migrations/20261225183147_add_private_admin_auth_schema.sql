-- Private, server-only state for wallet-based admin authorization.
-- The public Data API must never expose challenges, rate limits, or moderation audit records.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table private.admin_auth_challenges (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null check (wallet_address = lower(wallet_address)),
  chain_id bigint not null check (chain_id = 84532),
  domain text not null,
  uri text not null,
  nonce_hash text not null unique check (nonce_hash ~ '^[0-9a-f]{64}$'),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  check (expires_at > issued_at),
  check (expires_at <= issued_at + interval '10 minutes')
);

create index admin_auth_challenges_expiry_idx
  on private.admin_auth_challenges (expires_at);

create table private.admin_auth_rate_limits (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0),
  updated_at timestamptz not null default now()
);

create table private.admin_moderation_audit (
  id uuid primary key default gen_random_uuid(),
  chain_key text not null check (chain_key = 'base'),
  token_id uuid not null references public.tokens(id) on delete restrict,
  token_address text not null,
  actor_wallet text not null check (actor_wallet = lower(actor_wallet)),
  action text not null check (action in ('hide_listing', 'restore_listing')),
  previous_is_listed boolean not null,
  new_is_listed boolean not null,
  reason text not null check (length(trim(reason)) between 3 and 500),
  created_at timestamptz not null default now(),
  check (
    (action = 'hide_listing' and previous_is_listed = true and new_is_listed = false)
    or
    (action = 'restore_listing' and previous_is_listed = false and new_is_listed = true)
  )
);

create index admin_moderation_audit_token_created_idx
  on private.admin_moderation_audit (token_id, created_at desc);

alter table private.admin_auth_challenges enable row level security;
alter table private.admin_auth_rate_limits enable row level security;
alter table private.admin_moderation_audit enable row level security;

revoke all privileges on all tables in schema private from public, anon, authenticated;
grant select, insert, update, delete on private.admin_auth_challenges to service_role;
grant select, insert, update, delete on private.admin_auth_rate_limits to service_role;
grant select, insert on private.admin_moderation_audit to service_role;

create or replace function private.consume_admin_auth_challenge(
  p_id uuid,
  p_wallet_address text,
  p_nonce_hash text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  consumed boolean := false;
begin
  update private.admin_auth_challenges
  set consumed_at = now()
  where id = p_id
    and wallet_address = lower(p_wallet_address)
    and nonce_hash = p_nonce_hash
    and consumed_at is null
    and expires_at > now();

  consumed := found;
  return consumed;
end;
$$;

revoke all on function private.consume_admin_auth_challenge(uuid, text, text) from public, anon, authenticated;
grant execute on function private.consume_admin_auth_challenge(uuid, text, text) to service_role;

comment on schema private is 'Server-only MintOS authorization and moderation data; never expose through the Supabase Data API.';
comment on table private.admin_auth_challenges is 'Short-lived, single-use wallet signature challenges. Nonces are stored as SHA-256 hashes.';
comment on table private.admin_auth_rate_limits is 'Hashed-client-key rate-limit counters for admin challenge issuance.';
comment on table private.admin_moderation_audit is 'Append-only application audit history for MintOS listing visibility changes.';
