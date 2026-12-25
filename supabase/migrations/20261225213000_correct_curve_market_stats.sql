-- Keep marketplace statistics aligned with the latest curve state, including sells
-- and trade deletions. Historical maximum reserve is not graduation progress.
create or replace function public.refresh_mintos_token_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_token_id uuid;
begin
  if tg_op = 'DELETE' then
    target_token_id := old.token_id;
  else
    target_token_id := new.token_id;
  end if;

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
    least(100, greatest(0, coalesce(latest.real_eth_reserve_raw, 0)::numeric / 10000000000000000000 * 100)),
    now()
  from (select target_token_id as token_id) target
  left join public.trades t on t.token_id = target.token_id
  left join lateral (
    select
      last_trade.amount_in_raw::numeric / nullif(last_trade.token_amount_raw::numeric, 0) as price_native,
      last_trade.curve_eth_reserve_raw as real_eth_reserve_raw
    from public.trades last_trade
    where last_trade.token_id = target.token_id
    order by last_trade.block_number desc, last_trade.event_index desc
    limit 1
  ) latest on true
  group by latest.price_native, latest.real_eth_reserve_raw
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

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
