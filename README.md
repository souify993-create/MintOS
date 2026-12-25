# MintOS

A multi-chain token launchpad and bonding-curve marketplace.

## Product direction

- Base first; BNB Chain and Solana are planned network adapters.
- Open token creation with a fixed 1,000,000,000 token supply.
- Fair launches: no creator allocation or presale.
- ETH-denominated bonding-curve trading on Base.
- 1% platform fee on buys and sells.
- Permissionless graduation to a Base DEX with locked liquidity.
- Public marketplace; wallet connection is only required for on-chain actions.
- Admin moderation affects MintOS listing visibility, never token ownership.

## Development safety

The first release is developed and tested on Base Sepolia. Mainnet deployment, real-money trading, liquidity migration, and fee collection are out of scope until simulations, contract tests, and an independent security review are complete.

## Architecture

- Next.js application for discovery, token pages, creation, and admin moderation.
- Supabase Postgres for indexed metadata, listings, trades, and aggregate statistics.
- Solidity contracts for the Base token factory, fixed-supply ERC-20 tokens, bonding curves, and graduation.
- Chain-specific adapters so BNB Chain and Solana can be added without pretending their execution models are identical.

## Important economic parameters

The graduation threshold and bonding-curve parameters remain intentionally unset until simulation results are reviewed. Liquidity migration must account for all user liabilities and fees before allocating 100% of eligible net curve ETH to the DEX liquidity position.

## Status

Initial project setup. No production smart contracts have been deployed.
