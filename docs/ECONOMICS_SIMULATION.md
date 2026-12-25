# MintOS bonding-curve economics simulation

**Status: research model only — 10 ETH is selected as the initial Base Sepolia test target. No mainnet economics are approved.**

The current simulator in `lib/bonding-curve-sim.ts` models a constant-product curve with virtual reserves. It is a calculation aid, not production smart-contract code and not a quote source for live trades.

## Fixed product rules

- Fixed token supply: 1,000,000,000 units per launch.
- Fair launch: no presale, creator allocation, or team allocation.
- Trading fee: 1% on buys and sells.
- Base trading asset: ETH (WETH may be used by DEX integrations).
- Token creation has no MintOS platform fee; creators still pay network gas.
- Initial Base Sepolia test graduation threshold: 10 ETH of net curve ETH. This is a test configuration only.
- At graduation, 100% of eligible net curve ETH is intended for DEX liquidity.
- Liquidity position must be locked using a verifiable mechanism.

## Candidate curve math

The simulator uses a constant-product virtual-reserve model:

`k = virtualEthReserve × virtualTokenReserve`

For a buy:
1. Calculate the 1% platform fee from the gross ETH input.
2. Add only net ETH to the curve reserve.
3. Calculate token output from the constant-product invariant, rounding output down.
4. Stop trading once the configured net real-ETH threshold is reached.

For a sell:
1. Calculate gross ETH output from the invariant, rounding the required reserve up.
2. Calculate the 1% fee from gross ETH output.
3. Pay the seller net ETH and reduce the real curve reserve by gross ETH output.

The platform fee is separate from curve ETH and must never be included in user liabilities or the DEX liquidity amount.

## Questions the simulation must answer

1. What starting virtual ETH reserve produces a sensible initial price without requiring seed ETH?
2. How much of the 1 billion token supply is bought at each candidate graduation target?
3. What happens to the curve after representative buy/sell sequences?
4. Can the curve pay every valid sell before graduation?
5. How much net ETH remains after sells and fees?
6. At the graduation spot price, how many unsold tokens are needed to pair with all real curve ETH?
7. What happens to any unpaired token inventory? This must be explicitly decided; it cannot be silently added to liquidity if doing so changes the price.
8. Can graduation be completed permissionlessly and atomically without leaving a race window for sells or a stuck curve?
9. What happens if the DEX pool creation or liquidity-lock call reverts?
10. Does the LP lock cover the actual LP token or concentrated-liquidity position NFT?

## Scenario matrix

Compare, at minimum:
- Several starting virtual ETH reserves (low, medium, high).
- Several candidate net-ETH graduation targets (low, medium, high).
- Buy-only progression.
- Buy then partial sell.
- Buy then heavy sell.
- Multiple traders with small buys.
- A single large buy.
- A buy that crosses the graduation threshold.
- Repeated buy/sell cycles around the threshold.

The 10 ETH target is for Base Sepolia testing only. Virtual ETH reserve and initial price remain unselected; no numeric curve configuration is approved for mainnet.

## Important migration accounting

The intended 100% liquidity rule means 100% of **eligible net curve ETH**, not platform fees, not user funds owed elsewhere, and not an amount that causes the curve to become insolvent. The token side must be paired at the curve's terminal spot price. Any remaining unpaired token inventory needs an explicit, disclosed treatment such as a provable burn or permanent lock; this remains undecided.

## Graduation execution

A threshold condition does not itself submit an EVM transaction. The design must decide between:
- executing graduation atomically in the transaction that crosses the threshold; or
- freezing curve trades at the threshold and allowing anyone to call a permissionless graduation function.

The second approach requires safe handling if no one calls graduation and a clear incentive / operational plan that does not divert the promised liquidity.

## Security gates before Base Mainnet

- Unit, fuzz, invariant, and integration tests.
- Reentrancy, rounding, reserve accounting, and fee-recipient tests.
- DEX pool initialization and liquidity-position locking tests.
- Independent smart-contract security review.
- Mainnet deployment only after explicit approval.
