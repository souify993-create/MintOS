"use client";

import { useEffect, useMemo, useState } from "react";

type ChartTrade = {
  side: "buy" | "sell";
  amount_in_raw: string;
  token_amount_raw: string;
  occurred_at: string;
};
type Props = { trades: ChartTrade[]; decimals: number; symbol: string };
type Range = "1H" | "24H" | "7D" | "ALL";
type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };

function priceOf(trade: ChartTrade, decimals: number) {
  const eth = Number(trade.amount_in_raw) / 1e18;
  const tokens = Number(trade.token_amount_raw) / 10 ** decimals;
  if (!Number.isFinite(eth) || !Number.isFinite(tokens) || eth <= 0 || tokens <= 0) return 0;
  return eth / tokens;
}
function formatPrice(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return value.toLocaleString(undefined, { maximumSignificantDigits: 7 });
}

export function TokenPriceChart({ trades, decimals, symbol }: Props) {
  const [range, setRange] = useState<Range>("ALL");
  const [now, setNow] = useState(0);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const candles = useMemo(() => {
    const windows: Record<Exclude<Range, "ALL">, number> = {
      "1H": 60 * 60 * 1000,
      "24H": 24 * 60 * 60 * 1000,
      "7D": 7 * 24 * 60 * 60 * 1000,
    };
    const rows = trades
      .map((trade) => ({ time: new Date(trade.occurred_at).getTime(), price: priceOf(trade, decimals), volume: Number(trade.amount_in_raw) / 1e18 }))
      .filter((trade) => trade.price > 0 && Number.isFinite(trade.time))
      .sort((a, b) => a.time - b.time);
    const filtered = range === "ALL" || now === 0 ? rows : rows.filter((trade) => trade.time >= now - windows[range]);
    if (!filtered.length) return [] as Candle[];
    const span = Math.max(1, filtered[filtered.length - 1].time - filtered[0].time);
    const bucketMs = range === "1H" ? 60_000 : range === "24H" ? 15 * 60_000 : range === "7D" ? 60 * 60_000 : Math.max(60_000, Math.ceil(span / 48 / 60_000) * 60_000);
    const grouped = new Map<number, Candle>();
    for (const trade of filtered) {
      const bucket = Math.floor(trade.time / bucketMs) * bucketMs;
      const existing = grouped.get(bucket);
      if (!existing) grouped.set(bucket, { time: bucket, open: trade.price, high: trade.price, low: trade.price, close: trade.price, volume: trade.volume });
      else {
        existing.high = Math.max(existing.high, trade.price);
        existing.low = Math.min(existing.low, trade.price);
        existing.close = trade.price;
        existing.volume += trade.volume;
      }
    }
    return [...grouped.values()].sort((a, b) => a.time - b.time);
  }, [trades, decimals, range, now]);

  const first = candles[0];
  const latest = candles[candles.length - 1];
  const change = first && latest && first.open > 0 ? ((latest.close - first.open) / first.open) * 100 : null;
  const allValues = candles.flatMap((c) => [c.high, c.low]);
  const min = allValues.length ? Math.min(...allValues) : 0;
  const max = allValues.length ? Math.max(...allValues) : 0;
  const spread = max - min || Math.max(max * 0.08, max * 0.01, 1e-18);
  const y = (value: number) => 22 + ((max - value) / spread) * 188;
  const step = candles.length ? 832 / candles.length : 0;
  const bodyWidth = Math.max(3, Math.min(14, step * 0.58));

  return (
    <section className="token-chart-panel">
      <div className="token-chart-top">
        <div>
          <span className="token-chart-label">INDEXED PRICE HISTORY · CANDLESTICKS</span>
          <div className="token-chart-current">{latest ? formatPrice(latest.close) : "—"} <small>ETH / {symbol}</small></div>
          {change !== null && <span className={change >= 0 ? "chart-change-up" : "chart-change-down"}>{change >= 0 ? "+" : ""}{change.toFixed(2)}% in selected period</span>}
        </div>
        <div className="token-chart-ranges" aria-label="Chart time range">
          {(["1H", "24H", "7D", "ALL"] as Range[]).map((item) => (
            <button type="button" key={item} className={range === item ? "selected" : ""} onClick={() => setRange(item)}>{item}</button>
          ))}
        </div>
      </div>
      {candles.length === 0 ? (
        <div className="token-chart-empty"><strong>No price history yet</strong><p>Confirmed trades will build the candlestick chart as the indexer records them.</p></div>
      ) : (
        <>
          <div className="token-chart-plot candle-chart-plot">
            <svg viewBox="0 0 900 250" role="img" aria-label={`${symbol} candlestick price history in ETH`} preserveAspectRatio="none">
              {[22, 84, 147, 210].map((lineY) => <line key={lineY} x1="34" x2="866" y1={lineY} y2={lineY} className="chart-grid-line" />)}
              {candles.map((candle, index) => {
                const x = 34 + step * (index + 0.5);
                const top = Math.min(y(candle.open), y(candle.close));
                const bodyHeight = Math.max(2, Math.abs(y(candle.open) - y(candle.close)));
                const up = candle.close >= candle.open;
                return <g key={candle.time} className={up ? "candle-up" : "candle-down"}>
                  <line x1={x} x2={x} y1={y(candle.high)} y2={y(candle.low)} className="candle-wick"/>
                  <rect x={x - bodyWidth / 2} y={top} width={bodyWidth} height={bodyHeight} rx="1.5" className="candle-body"/>
                </g>;
              })}
              <text x="866" y="17" textAnchor="end" className="chart-axis-label">{formatPrice(max)}</text>
              <text x="866" y="238" textAnchor="end" className="chart-axis-label">{formatPrice(min)}</text>
            </svg>
          </div>
          <div className="token-chart-foot"><span>{new Date(first!.time).toLocaleString()}</span><span>{candles.length} candles · {trades.length} indexed trades</span><span>{new Date(latest!.time).toLocaleString()}</span></div>
        </>
      )}
      <p className="token-chart-note">Candles are aggregated from confirmed on-chain buy and sell execution prices. No synthetic price data is used.</p>
    </section>
  );
}
