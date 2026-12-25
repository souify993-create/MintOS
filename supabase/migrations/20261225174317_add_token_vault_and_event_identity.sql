alter table public.tokens
  add column if not exists vault_address text,
  add column if not exists creation_log_index integer;

create index if not exists tokens_vault_address_idx
  on public.tokens (chain_key, vault_address)
  where vault_address is not null;

comment on column public.tokens.vault_address is
  'Curve vault emitted by the verified factory at token creation.';
comment on column public.tokens.creation_log_index is
  'Log index of the TokenCreated event; used for audit and deterministic indexing.';
