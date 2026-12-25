"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatEther, parseEther } from "viem";
import {
  createInitialCurveState,
  quoteBuy,
  quoteGraduation
} from "@/lib/bonding-curve-sim";

const SUPPLY = 1_000_000_000n * 10n ** 18n;
const FEE_BPS = 100n;
const ETH = 10n ** 18n;

type Scenario = {
  virtualEth: string;
  target: string;
  soldPercent: number;
  startingPrice: string;
  terminalPrice: string;
  liquidityEth: string;
  liquidityTokens: string;
  unpairedPercent: number;
  fees: string;
};

function simulate(virtualEth: string, target: string): Scenario {
  const virtualEthWei = parseEther(virtualEth);
  const targetWei = parseEther(target);
  let state = createInitialCurveState({
    virtualEthReserve: virtualEthWei,
    virtualTokenReserve: SUPPLY,
    realTokenInventory: SUPPLY,
    feeBps: FEE_BPS,
    graduationTargetNetEth: targetWei
  });

  const startingPriceWei = (virtualEthWei * ETH) / SUPPLY;
  const chunk = ETH / 4n;
  let guard = 0;

  while (!state.graduated && state.realEthReserve < targetWei && guard < 10000) {
    const remaining = targetWei - state.realEthReserve;
    let low = 1n;
    let high = chunk < remaining * 2n ? chunk : remaining * 2n;
    let best = 0n;

    while (low <= high) {
      const mid = (low + high) / 2n;
      const fee = (mid * FEE_BPS) / 10_000n;
      const net = mid - fee;
      if (net <= remaining) {
        best = mid;
        low = mid + 1n;
      } else {
        high = mid - 1n;
      }
    }

    if (best <= 0n) break;
    try {
      state = quoteBuy(state, best, FEE_BPS, targetWei).nextState;
    } catch {
      break;
    }
    guard++;
  }

  if (!state.graduated) {
    throw new Error("This scenario could not reach its graduation target safely.");
  }

  const graduation = quoteGraduation(state);
  const soldPercent = Number((state.tokensSold * 10_000n) / SUPPLY) / 100;
  const unpairedPercent = Number((graduation.unpairedTokenInventory * 10_000n) / SUPPLY) / 100;
  const terminalPriceWei = (state.virtualEthReserve * ETH) / state.virtualTokenReserve;

  return {
    virtualEth,
    target,
    soldPercent,
    startingPrice: formatEther(startingPriceWei),
    terminalPrice: formatEther(terminalPriceWei),
    liquidityEth: formatEther(graduation.ethToLiquidity),
    liquidityTokens: formatEther(graduation.tokensToLiquidity),
    unpairedPercent,
    fees: formatEther(graduation.remainingPlatformFees)
  };
}

function compact(value: string, digits = 4) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export default function SimulatorPage() {
  const [virtualEth, setVirtualEth] = useState("0.1");
  const [target, setTarget] = useState("10");
  const [error, setError] = useState("");

  const result = useMemo(() => {
    try {
      return simulate(virtualEth, target);
    } catch (cause) {
      return null;
    }
  }, [virtualEth, target]);

  const comparisons = useMemo(() => {
    const reserves = ["0.05", "0.1", "0.25", "0.5", "1"];
    const targets = ["5", "10", "20", "50"];
    return reserves.flatMap((reserve) => targets.map((graduationTarget) => {
      try {
        return simulate(reserve, graduationTarget);
      } catch {
        return null;
      }
    })).filter((item): item is Scenario => item !== null);
  }, []);

  function updateVirtual(value: string) {
    setVirtualEth(value);
    setError("");
  }

  function updateTarget(value: string) {
    setTarget(value);
    setError("");
  }

  return (
    <main className="sim-shell">
      <header className="sim-topbar">
        <Link href="/" className="sim-brand"><span className="sim-brand-mark">M</span> MintOS <span>ECONOMICS LAB</span></Link>
        <Link href="/" className="sim-back">← Back to marketplace</Link>
      </header>

      <section className="sim-intro">
        <div className="sim-eyebrow"><span /> BONDING CURVE RESEARCH</div>
        <h1>Find the right <em>launch economics.</em></h1>
        <p>Compare how virtual reserves and graduation targets affect token distribution, liquidity and the initial price. Nothing here is deployed or finalized.</p>
      </section>

      <section className="sim-controls">
        <div className="sim-control">
          <label htmlFor="virtual-reserve">Starting virtual ETH reserve</label>
          <div className="sim-input-wrap"><input id="virtual-reserve" inputMode="decimal" value={virtualEth} onChange={(event) => updateVirtual(event.target.value)} /><span>ETH</span></div>
          <small>Sets the initial price. No real ETH is deposited.</small>
        </div>
        <div className="sim-control">
          <label htmlFor="graduation-target">Graduation target</label>
          <div className="sim-input-wrap"><input id="graduation-target" inputMode="decimal" value={target} onChange={(event) => updateTarget(event.target.value)} /><span>ETH</span></div>
          <small>Net ETH accumulated by the curve before graduation.</small>
        </div>
        <div className="sim-control sim-fee">
          <label>MintOS trading fee</label>
          <strong>1.00%</strong>
          <small>Applied to buys and sells. Sell behavior is tested separately.</small>
        </div>
      </section>

      {result ? (
        <section className="sim-results">
          <div className="sim-result-heading"><div><div className="sim-eyebrow">SELECTED SCENARIO</div><h2>{result.virtualEth} ETH virtual reserve <span>·</span> {result.target} ETH target</h2></div><span className="sim-test-pill">SIMULATED</span></div>
          <div className="sim-metrics">
            <article><small>Supply sold at graduation</small><strong>{result.soldPercent.toFixed(2)}%</strong><span>Of the 1 billion fixed supply</span></article>
            <article><small>Starting price</small><strong>{compact(result.startingPrice, 10)}</strong><span>ETH per token</span></article>
            <article><small>Terminal curve price</small><strong>{compact(result.terminalPrice, 10)}</strong><span>ETH per token</span></article>
            <article><small>ETH for liquidity</small><strong>{compact(result.liquidityEth, 4)} ETH</strong><span>100% of net curve ETH</span></article>
            <article><small>Tokens paired to liquidity</small><strong>{compact(result.liquidityTokens, 0)}</strong><span>At terminal curve price</span></article>
            <article><small>Unpaired token inventory</small><strong>{result.unpairedPercent.toFixed(2)}%</strong><span>Of total token supply; treatment undecided</span></article>
          </div>
          <div className="sim-fee-note"><span>Platform fees accumulated</span><strong>{compact(result.fees, 6)} ETH</strong><small>Excluded from the liquidity reserve.</small></div>
        </section>
      ) : (
        <div className="sim-error">Enter valid positive ETH amounts to calculate this scenario.</div>
      )}

      <section className="sim-comparison">
        <div className="sim-section-heading"><div><div className="sim-eyebrow">SCENARIO MATRIX</div><h2>Compare 20 combinations.</h2><p>All scenarios use 1 billion tokens, a 1% buy fee and 100% of net curve ETH allocated to liquidity.</p></div></div>
        <div className="sim-table-wrap">
          <table className="sim-table">
            <thead><tr><th>Virtual ETH</th><th>Target ETH</th><th>Supply sold</th><th>Liquidity ETH</th><th>Unpaired supply</th></tr></thead>
            <tbody>{comparisons.map((scenario) => (
              <tr key={scenario.virtualEth + "-" + scenario.target}>
                <td>{scenario.virtualEth}</td><td>{scenario.target}</td><td>{scenario.soldPercent.toFixed(2)}%</td><td>{compact(scenario.liquidityEth, 3)}</td><td>{scenario.unpairedPercent.toFixed(2)}%</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className="sim-warning">
        <strong>Important: research model only</strong>
        <p>This simplified constant-product model does not yet represent per-wallet balances, slippage limits, transaction ordering, MEV, gas costs, DEX pool fees or liquidity-lock mechanics. The unpaired token balance still needs an explicit burn or lock decision. No graduation target or curve parameter has been approved.</p>
      </section>
      <footer className="sim-footer">MINTOS · BASE FIRST · FAIR LAUNCH BY DESIGN</footer>
    </main>
  );
}
