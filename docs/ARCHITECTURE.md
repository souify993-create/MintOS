# MintOS architecture

## Current delivery scope

The first executable target is Base Sepolia only. BNB Chain and Solana are represented in the data model and network registry, but their contracts and wallet flows are not active.

## Application layers

### Web application
- Next.js App Router.
- Mobile-first public marketplace.
- Wagmi + viem for EVM wallet connections.
- Base Sepolia is the only enabled EVM network during the test phase.
- WalletConnect is optional and enabled only when a WalletConnect project ID is configured.

### Data layer
Supabase stores indexed, query-friendly projections:
- Profiles keyed by chain and wallet address (Solana addresses are case-sensitive).
- Token metadata and moderation/listing status.
- Canonical trade event records with chain transaction and event identity.
- Cached token statistics and graduation progress.
- Indexer cursors and moderator wallet registry.

The chain remains authoritative for token ownership, balances, swaps, reserves, fees, and graduation. Database rows are never proof of ownership or a substitute for transaction receipts.

### Chain adapters
- Base and BNB Chain can share EVM tooling and Solidity contract patterns, but each network has distinct chain IDs, RPCs, gas assets, deployment addresses, and liquidity venues.
- Solana requires a separate program and transaction adapter. Its address encoding and token program model are not EVM-compatible.
- Chain-specific implementations must emit a normalized event model for the marketplace.

## Contract modules planned for Base

1. Fixed-supply ERC-20 implementation.
2. Non-upgradeable token factory.
3. Bonding-curve controller / per-token curve state.
4. Fee accounting and treasury recipient.
5. Permissionless graduation coordinator.
6. DEX pool initializer and liquidity-position locker.

The final module boundaries depend on curve simulations and DEX selection. Do not deploy contracts until those decisions are documented and tested.

## Trust boundaries

- Public clients receive read-only Supabase access to visible listings, profiles, trades, and stats.
- No public client write policy is enabled for indexed chain data.
- A trusted indexer verifies chain receipts/logs before inserting rows.
- Moderation uses an authenticated admin workflow and may hide a listing, but cannot change on-chain ownership or token state.
- No wallet private key, seed phrase, or Supabase service-role key belongs in browser code.
- The browser only signs user-initiated wallet transactions.

## Test and release sequence

1. Validate the app build and wallet connection on Base Sepolia.
2. Implement and simulate the candidate curve with integer arithmetic.
3. Write Solidity contracts and unit/fuzz/invariant tests.
4. Deploy to Base Sepolia and test creation, buys, sells, fees, and graduation.
5. Verify DEX liquidity pairing and LP position locking.
6. Obtain independent security review and fix all findings.
7. Mainnet deployment only after explicit release approval.
