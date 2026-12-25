export const BPS_DENOMINATOR = 10_000n;

export type CurveParameters = {
  virtualEthReserve: bigint;
  virtualTokenReserve: bigint;
  realTokenInventory: bigint;
  feeBps: bigint;
  graduationTargetNetEth: bigint;
};

export type CurveState = {
  virtualEthReserve: bigint;
  virtualTokenReserve: bigint;
  realEthReserve: bigint;
  realTokenInventory: bigint;
  platformFeesCollected: bigint;
  tokensSold: bigint;
  graduated: boolean;
};

export type BuyQuote = {
  grossEthIn: bigint;
  platformFee: bigint;
  netEthToCurve: bigint;
  tokensOut: bigint;
  nextState: CurveState;
};

export type SellQuote = {
  tokensIn: bigint;
  grossEthOut: bigint;
  platformFee: bigint;
  netEthToSeller: bigint;
  nextState: CurveState;
};

function ceilDiv(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error("Denominator must be positive");
  return (numerator + denominator - 1n) / denominator;
}

function assertPositive(value: bigint, label: string) {
  if (value <= 0n) throw new Error(`${label} must be greater than zero`);
}

function assertFee(feeBps: bigint) {
  if (feeBps < 0n || feeBps >= BPS_DENOMINATOR) {
    throw new Error("Fee must be between 0 and 9,999 basis points");
  }
}

export function createInitialCurveState(parameters: CurveParameters): CurveState {
  assertPositive(parameters.virtualEthReserve, "Virtual ETH reserve");
  assertPositive(parameters.virtualTokenReserve, "Virtual token reserve");
  assertPositive(parameters.realTokenInventory, "Real token inventory");
  if (parameters.feeBps < 0n || parameters.feeBps >= BPS_DENOMINATOR) {
    throw new Error("Fee must be between 0 and 9,999 basis points");
  }
  if (parameters.graduationTargetNetEth <= 0n) {
    throw new Error("Graduation target must be greater than zero");
  }
  return {
    virtualEthReserve: parameters.virtualEthReserve,
    virtualTokenReserve: parameters.virtualTokenReserve,
    realEthReserve: 0n,
    realTokenInventory: parameters.realTokenInventory,
    platformFeesCollected: 0n,
    tokensSold: 0n,
    graduated: false
  };
}

/**
 * Constant-product virtual-reserve quote model for economic simulation only.
 * This module is not production contract code and must not be used to submit trades.
 * Rounding favors the curve: token output rounds down and ETH reserve requirements round up.
 */
export function quoteBuy(
  state: CurveState,
  grossEthIn: bigint,
  feeBps: bigint,
  graduationTargetNetEth: bigint
): BuyQuote {
  if (state.graduated) throw new Error("Curve has graduated");
  assertFee(feeBps);
  assertPositive(grossEthIn, "ETH input");
  const fee = (grossEthIn * feeBps) / BPS_DENOMINATOR;
  const net = grossEthIn - fee;
  assertPositive(net, "Net ETH input");
  if (state.realEthReserve + net > graduationTargetNetEth) {
    throw new Error("Buy exceeds remaining graduation capacity");
  }

  const invariant = state.virtualEthReserve * state.virtualTokenReserve;
  const nextVirtualEth = state.virtualEthReserve + net;
  const nextVirtualToken = ceilDiv(invariant, nextVirtualEth);
  const tokensOut = state.virtualTokenReserve - nextVirtualToken;
  if (tokensOut <= 0n) throw new Error("Trade is too small to receive a token unit");
  if (tokensOut > state.realTokenInventory) throw new Error("Insufficient curve token inventory");

  const nextState: CurveState = {
    virtualEthReserve: nextVirtualEth,
    virtualTokenReserve: nextVirtualToken,
    realEthReserve: state.realEthReserve + net,
    realTokenInventory: state.realTokenInventory - tokensOut,
    platformFeesCollected: state.platformFeesCollected + fee,
    tokensSold: state.tokensSold + tokensOut,
    graduated: state.realEthReserve + net >= graduationTargetNetEth
  };

  return { grossEthIn, platformFee: fee, netEthToCurve: net, tokensOut, nextState };
}

export function quoteSell(
  state: CurveState,
  tokensIn: bigint,
  feeBps: bigint
): SellQuote {
  if (state.graduated) throw new Error("Curve has graduated");
  assertFee(feeBps);
  assertPositive(tokensIn, "Token input");
  if (tokensIn > state.tokensSold) throw new Error("Sell exceeds tokens previously sold by the curve");

  const invariant = state.virtualEthReserve * state.virtualTokenReserve;
  const nextVirtualToken = state.virtualTokenReserve + tokensIn;
  const nextVirtualEth = ceilDiv(invariant, nextVirtualToken);
  const grossEthOut = state.virtualEthReserve - nextVirtualEth;
  if (grossEthOut <= 0n) throw new Error("Trade is too small to receive an ETH unit");
  if (grossEthOut > state.realEthReserve) throw new Error("Insufficient real ETH reserve");

  const fee = (grossEthOut * feeBps) / BPS_DENOMINATOR;
  const netEthToSeller = grossEthOut - fee;
  const nextState: CurveState = {
    virtualEthReserve: nextVirtualEth,
    virtualTokenReserve: nextVirtualToken,
    realEthReserve: state.realEthReserve - grossEthOut,
    realTokenInventory: state.realTokenInventory + tokensIn,
    platformFeesCollected: state.platformFeesCollected + fee,
    tokensSold: state.tokensSold - tokensIn,
    graduated: false
  };

  return { tokensIn, grossEthOut, platformFee: fee, netEthToSeller, nextState };
}

export type GraduationQuote = {
  ethToLiquidity: bigint;
  tokensToLiquidity: bigint;
  unpairedTokenInventory: bigint;
  spotPriceNumerator: bigint;
  spotPriceDenominator: bigint;
  remainingPlatformFees: bigint;
};

/**
 * Estimates a price-continuous DEX pair using all real curve ETH.
 * Any unpaired curve token inventory is reported explicitly; the simulator
 * intentionally does not decide whether that inventory is burned or locked.
 */
export function quoteGraduation(state: CurveState): GraduationQuote {
  if (!state.graduated) throw new Error("Graduation threshold has not been reached");
  assertPositive(state.realEthReserve, "Curve ETH reserve");
  const tokensToLiquidity = (state.realEthReserve * state.virtualTokenReserve) / state.virtualEthReserve;
  if (tokensToLiquidity <= 0n || tokensToLiquidity > state.realTokenInventory) {
    throw new Error("The proposed curve parameters cannot form a valid price-continuous liquidity pair");
  }
  return {
    ethToLiquidity: state.realEthReserve,
    tokensToLiquidity,
    unpairedTokenInventory: state.realTokenInventory - tokensToLiquidity,
    spotPriceNumerator: state.virtualEthReserve,
    spotPriceDenominator: state.virtualTokenReserve,
    remainingPlatformFees: state.platformFeesCollected
  };
}
