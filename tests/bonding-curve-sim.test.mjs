import test from "node:test";
import assert from "node:assert/strict";
import {
  createInitialCurveState,
  quoteBuy,
  quoteSell,
  quoteGraduation
} from "../lib/bonding-curve-sim.ts";

const ETH = 10n ** 18n;
const SUPPLY = 1_000_000_000n * 10n ** 18n;
const FEE_BPS = 100n;

test("buy and sell apply the 1% fee and preserve positive reserves", () => {
  const initial = createInitialCurveState({
    virtualEthReserve: ETH / 10n,
    virtualTokenReserve: SUPPLY,
    realTokenInventory: SUPPLY,
    feeBps: FEE_BPS,
    graduationTargetNetEth: 5n * ETH
  });

  const buy = quoteBuy(initial, ETH / 10n, FEE_BPS, 5n * ETH);
  assert.equal(buy.platformFee, ETH / 1000n);
  assert.ok(buy.tokensOut > 0n);
  assert.ok(buy.nextState.realEthReserve > 0n);

  const sell = quoteSell(buy.nextState, buy.tokensOut / 2n, FEE_BPS);
  assert.ok(sell.grossEthOut > sell.platformFee);
  assert.ok(sell.netEthToSeller > 0n);
  assert.ok(sell.nextState.realEthReserve > 0n);
  assert.ok(sell.nextState.platformFeesCollected > buy.nextState.platformFeesCollected);
});

test("buy cannot overrun the graduation target", () => {
  const initial = createInitialCurveState({
    virtualEthReserve: ETH,
    virtualTokenReserve: SUPPLY,
    realTokenInventory: SUPPLY,
    feeBps: FEE_BPS,
    graduationTargetNetEth: ETH / 20n
  });

  assert.throws(
    () => quoteBuy(initial, ETH / 10n, FEE_BPS, ETH / 20n),
    /exceeds remaining graduation capacity/
  );
});

test("graduation quote sends all real curve ETH and reports unpaired tokens", () => {
  const target = ETH;
  const initial = createInitialCurveState({
    virtualEthReserve: ETH / 10n,
    virtualTokenReserve: SUPPLY,
    realTokenInventory: SUPPLY,
    feeBps: FEE_BPS,
    graduationTargetNetEth: target
  });

  // 1.010101010101010101 ETH gross, less the 1% fee, is exactly 1 ETH net.
  const buy = quoteBuy(initial, 1_010_101_010_101_010_101n, FEE_BPS, target);
  assert.equal(buy.nextState.realEthReserve, target);
  assert.equal(buy.nextState.graduated, true);

  const graduation = quoteGraduation(buy.nextState);
  assert.equal(graduation.ethToLiquidity, target);
  assert.ok(graduation.tokensToLiquidity > 0n);
  assert.ok(graduation.unpairedTokenInventory > 0n);
  assert.ok(graduation.remainingPlatformFees > 0n);
});
