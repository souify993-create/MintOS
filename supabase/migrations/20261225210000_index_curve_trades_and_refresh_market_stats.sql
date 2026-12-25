-- Store the curve's real ETH reserve alongside each indexed trade so
-- marketplace graduation progress can be derived from confirmed chain events.
alter table public.trades
  add column if not exists curve_eth_reserve_raw numeric(78,0) not null default 0;

create or replace function public.refresh_mintos_token_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_token_id uuid := coalesce(new.token_id, old.token_id);
begin
  insert into public.token_stats (
    token_id,
    price_native,
    market_cap_native,
    volume_1h_native,
    volume_24h_native,
    unique_traders_24h,
    trades_24h,
    graduation_progress,
    updated_at
  )
  select
    target_token_id,
    latest.price_native,
    latest.price_native * 1000000000,
    coalesce(sum(t.amount_in_raw) filter (where t.occurred_at >= now() - interval '1 hour'), 0) / 1e18,
    coalesce(sum(t.amount_in_raw) filter (where t.occurred_at >= now() - interval '24 hours'), 0) / 1e18,
    count(distinct t.trader_address) filter (where t.occurred_at >= now() - interval '24 hours'),
    count(*) filter (where t.occurred_at >= now() - interval '24 hours'),
    least(100, greatest(0, coalesce(max(t.curve_eth_reserve_raw), 0)::numeric / 10000000000000000000 * 100)),
    now()
  from public.trades t
  cross join lateral (
    select (last_trade.amount_in_raw::numeric / nullif(last_trade.token_amount_raw::numeric, 0)) as price_native
    from public.trades last_trade
    where last_trade.token_id = target_token_id
    order by last_trade.block_number desc, last_trade.event_index desc
    limit 1
  ) latest
  where t.token_id = target_token_id
  group by latest.price_native
  on conflict (token_id) do update set
    price_native = excluded.price_native,
    market_cap_native = excluded.market_cap_native,
    volume_1h_native = excluded.volume_1h_native,
    volume_24h_native = excluded.volume_24h_native,
    unique_traders_24h = excluded.unique_traders_24h,
    trades_24h = excluded.trades_24h,
    graduation_progress = excluded.graduation_progress,
    updated_at = excluded.updated_at;

  if exists (
    select 1 from public.token_stats s
    where s.token_id = target_token_id and s.graduation_progress >= 100
  ) then
    update public.tokens set status = 'graduated', updated_at = now()
    where id = target_token_id and status in ('active', 'graduating');
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function public.refresh_mintos_token_stats() from public, anon, authenticated;

drop trigger if exists refresh_mintos_token_stats_after_trade on public.trades;
create trigger refresh_mintos_token_stats_after_trade
after insert or update or delete on public.trades
for each row execute function public.refresh_mintos_token_stats();

comment on column public.trades.curve_eth_reserve_raw is
  'Real ETH reserve emitted by the curve vault, in wei, for graduation progress.';
