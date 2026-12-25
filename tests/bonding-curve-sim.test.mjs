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


test("curve invariant does not decrease after buys or sells", () => {
  const initial = createInitialCurveState({
    virtualEthReserve: ETH,
    virtualTokenReserve: SUPPLY,
    realTokenInventory: SUPPLY,
    feeBps: FEE_BPS,
    graduationTargetNetEth: 20n * ETH
  });
  const invariantBefore = initial.virtualEthReserve * initial.virtualTokenReserve;
  const buy = quoteBuy(initial, ETH / 5n, FEE_BPS, 20n * ETH);
  const invariantAfterBuy = buy.nextState.virtualEthReserve * buy.nextState.virtualTokenReserve;
  assert.ok(invariantAfterBuy >= invariantBefore);

  const sell = quoteSell(buy.nextState, buy.tokensOut / 3n, FEE_BPS);
  const invariantAfterSell = sell.nextState.virtualEthReserve * sell.nextState.virtualTokenReserve;
  assert.ok(invariantAfterSell >= invariantAfterBuy);
});

test("sell rejects more tokens than have been sold into the curve", () => {
  const initial = createInitialCurveState({
    virtualEthReserve: ETH,
    virtualTokenReserve: SUPPLY,
    realTokenInventory: SUPPLY,
    feeBps: FEE_BPS,
    graduationTargetNetEth: 20n * ETH
  });
  assert.throws(() => quoteSell(initial, 1n, FEE_BPS), /exceeds tokens previously sold/);
});

test("invalid fees and zero-value trades are rejected", () => {
  const initial = createInitialCurveState({
    virtualEthReserve: ETH,
    virtualTokenReserve: SUPPLY,
    realTokenInventory: SUPPLY,
    feeBps: FEE_BPS,
    graduationTargetNetEth: 20n * ETH
  });
  assert.throws(() => quoteBuy(initial, 0n, FEE_BPS, 20n * ETH), /ETH input must be greater than zero/);
  assert.throws(() => quoteBuy(initial, ETH, 10_000n, 20n * ETH), /Fee must be between/);
  assert.throws(() => quoteSell(initial, 1n, -1n), /Fee must be between/);
});

test("buy and sell fees are tracked separately from the real curve reserve", () => {
  const initial = createInitialCurveState({
    virtualEthReserve: ETH,
    virtualTokenReserve: SUPPLY,
    realTokenInventory: SUPPLY,
    feeBps: FEE_BPS,
    graduationTargetNetEth: 20n * ETH
  });
  const buy = quoteBuy(initial, ETH, FEE_BPS, 20n * ETH);
  assert.equal(buy.platformFee, ETH / 100n);
  assert.equal(buy.nextState.realEthReserve, ETH - ETH / 100n);
  assert.equal(buy.nextState.platformFeesCollected, ETH / 100n);

  const sell = quoteSell(buy.nextState, buy.tokensOut / 4n, FEE_BPS);
  assert.ok(sell.platformFee > 0n);
  assert.equal(
    sell.nextState.platformFeesCollected,
    buy.nextState.platformFeesCollected + sell.platformFee
  );
  assert.equal(
    sell.nextState.realEthReserve,
    buy.nextState.realEthReserve - sell.grossEthOut
  );
});


test("10 ETH Base Sepolia target graduates exactly and keeps fees outside liquidity", () => {
  const target = 10n * ETH;
  const initial = createInitialCurveState({
    virtualEthReserve: ETH,
    virtualTokenReserve: SUPPLY,
    realTokenInventory: SUPPLY,
    feeBps: FEE_BPS,
    graduationTargetNetEth: target
  });

  // 10.101010101010101010 ETH gross less the rounded 1% fee is exactly 10 ETH net.
  const buy = quoteBuy(initial, 10_101_010_101_010_101_010n, FEE_BPS, target);
  assert.equal(buy.nextState.realEthReserve, target);
  assert.equal(buy.nextState.graduated, true);
  assert.equal(buy.nextState.platformFeesCollected, 101_010_101_010_101_010n);

  const graduation = quoteGraduation(buy.nextState);
  assert.equal(graduation.ethToLiquidity, target);
  assert.equal(graduation.remainingPlatformFees, buy.nextState.platformFeesCollected);
  assert.ok(graduation.tokensToLiquidity > 0n);
  assert.ok(graduation.tokensToLiquidity <= buy.nextState.realTokenInventory);
});
