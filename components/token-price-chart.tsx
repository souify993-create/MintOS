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

function priceOf(trade: ChartTrade, decimals: number) {
  const eth = Number(trade.amount_in_raw) / 1e18;
  const tokens = Number(trade.token_amount_raw) / 10 ** decimals;
  if (!Number.isFinite(eth) || !Number.isFinite(tokens) || tokens <= 0) return 0;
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
  const points = useMemo(() => {
    const windows: Record<Exclude<Range, "ALL">, number> = {
      "1H": 60 * 60 * 1000,
      "24H": 24 * 60 * 60 * 1000,
      "7D": 7 * 24 * 60 * 60 * 1000,
    };
    const pointsForRange = trades
      .map((trade) => ({ ...trade, time: new Date(trade.occurred_at).getTime(), price: priceOf(trade, decimals) }))
      .filter((trade) => trade.price > 0 && Number.isFinite(trade.time))
      .sort((a, b) => a.time - b.time);
    return range === "ALL" || now === 0 ? pointsForRange : pointsForRange.filter((trade) => trade.time >= now - windows[range]);
  }, [trades, decimals, range, now]);

  const latest = points.at(-1);
  const first = points[0];
  const positive = points.map((point) => point.price);
  const min = positive.length ? Math.min(...positive) : 0;
  const max = positive.length ? Math.max(...positive) : 0;
  const spread = max - min || Math.max(max * 0.08, max * 0.01, 1e-18);
  const coordinates = points.map((point, index) => ({
    x: points.length < 2 ? 450 : 34 + (index / (points.length - 1)) * 832,
    y: 20 + ((max - point.price) / spread) * 190,
  }));
  const line = coordinates.map((point) => `${point.x},${point.y}`).join(" ");
  const area = coordinates.length > 1 ? `34,220 ${line} 866,220` : "";
  const change = first && latest && first.price > 0 ? ((latest.price - first.price) / first.price) * 100 : null;

  return (
    <section className="token-chart-panel">
      <div className="token-chart-top">
        <div>
          <span className="token-chart-label">PRICE CHART</span>
          <div className="token-chart-current">{latest ? formatPrice(latest.price) : "—"} <small>ETH / {symbol}</small></div>
          {change !== null && <span className={change >= 0 ? "chart-change-up" : "chart-change-down"}>{change >= 0 ? "+" : ""}{change.toFixed(2)}% in selected period</span>}
        </div>
        <div className="token-chart-ranges" aria-label="Chart time range">
          {(["1H", "24H", "7D", "ALL"] as Range[]).map((item) => (
            <button type="button" key={item} className={range === item ? "selected" : ""} onClick={() => setRange(item)}>{item}</button>
          ))}
        </div>
      </div>
      {points.length === 0 ? (
        <div className="token-chart-empty"><strong>No price history yet</strong><p>Confirmed trades will build the price chart as the indexer records them.</p></div>
      ) : (
        <>
          <div className="token-chart-plot">
            <svg viewBox="0 0 900 240" role="img" aria-label={`${symbol} trade price history in ETH`} preserveAspectRatio="none">
              {[20, 83, 146, 220].map((y) => <line key={y} x1="34" x2="866" y1={y} y2={y} className="chart-grid-line" />)}
              <polygon points={area} className="chart-area" />
              {points.length > 1 ? <polyline points={line} className="chart-line" /> : <circle cx="450" cy={coordinates[0]?.y ?? 120} r="5" className="chart-point" />}
              {coordinates.length > 0 && <circle cx={coordinates[coordinates.length - 1].x} cy={coordinates[coordinates.length - 1].y} r="5" className="chart-point" />}
            </svg>
          </div>
          <div className="token-chart-foot"><span>{new Date(first!.time).toLocaleString()}</span><span>{points.length} indexed trades</span><span>{new Date(latest!.time).toLocaleString()}</span></div>
        </>
      )}
      <p className="token-chart-note">Trade execution prices derived from indexed on-chain buy and sell events. The chart uses the latest 500 indexed trades currently loaded from the indexer.</p>
    </section>
  );
}
