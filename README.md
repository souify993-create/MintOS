# MintOS

A fair-launch token launchpad and discovery marketplace, starting with Base.

## Product rules

- Base Sepolia EVM flow remains available; Solana Mainnet wallet connection (Phantom and Solflare) is enabled as the first Solana integration milestone.\n- Solana SPL token creation, metadata, indexing, bonding-curve trading and DEX graduation are not enabled yet.
- Fixed supply: 1,000,000,000 tokens per launch.
- Fair launch: no presale and no creator/team allocation.
- Token creation has no MintOS platform fee; creators pay their own network gas.
- ETH-denominated bonding-curve trading on Base.
- 1% platform fee on buys and sells.
- Graduation is intended to be permissionless.
- 100% of eligible net curve ETH is intended for DEX liquidity.
- LP liquidity must be verifiably locked.
- Public browsing requires no account; a wallet is needed only for on-chain actions.
- Admin moderation controls MintOS listing visibility, never on-chain ownership.

## Current development status

**Development foundation only. Base trading is testnet-only. Solana Mainnet is wallet-connect only at this stage; no Solana token transactions are enabled.**

Implemented:
- Responsive MintOS marketplace landing page with a Base Sepolia token-creation form.
- Marketplace view backed by indexed Supabase token listings; refreshes periodically and displays token price, 24-hour volume, market cap and graduation progress alongside BaseScan links.
- Base Sepolia launch indexer: scans confirmed `TokenCreated` logs in bounded block chunks, writes token projections idempotently, and checkpoints the last processed block in Supabase. The indexer is idle until deployment configuration is supplied.
- Supabase token schema extended with curve-vault address and creation log index for launch provenance.
- Base Sepolia wallet connection (injected wallets and Coinbase Wallet).\n- Solana Mainnet wallet connection for Phantom and Solflare, including SOL balance display and a Base/Solana network selector.
- Typed factory ABI and wallet transaction flow, gated until a verified factory address is configured; shows transaction status and BaseScan link.
- Multi-chain configuration registry (Base active; BNB and Solana planned).
- Supabase schema for profiles, tokens, trades, token statistics, indexer cursors and moderator wallets.
- Parameterized constant-product bonding-curve research simulator.
- Interactive economics lab at `/simulator`, comparing virtual ETH reserves and graduation targets.
- Fixed-supply ERC-20 token contract based on OpenZeppelin; 1 billion tokens are minted to the supplied curve-holder address, with no creator allocation or privileged mint function.
- Permissionless creation-stage factory: deploys a dedicated vault and token, assigns the entire supply to that vault, and records creator/token/vault registry data.
- Paginated on-chain token registry and validation for token name and symbol.
- Configurable constant-product buy/sell vaults with 1% fees, separate fee accounting, exact 10 ETH test graduation threshold, reserve caps and post-graduation trade stop.
- Buy/sell quote views and transaction-level slippage protection.
- Base Sepolia trade-event indexer for buys and sells, with bounded RPC concurrency and duplicate-safe database writes.
- Database triggers for price, volume, trader counts, trade counts and current graduation progress.
- Factory fixes the initial virtual ETH reserve and fee recipient at deployment; the Base Sepolia deployment script uses the user-approved 5 ETH virtual reserve.
- Foundry tests for fixed supply, decimals, initial allocation, transfers, factory registration, independent launches, pagination and metadata validation.
- CI workflow for Solidity tests, dependency audit, type checking, simulator tests, lint and production build.

Not yet implemented:
- DEX graduation, liquidity-pool creation and verifiable LP locking.
- Admin moderation interface.
- Full marketplace presentation of indexed price, volume and graduation statistics (the database calculations exist; the UI still needs completion).
- Complete Base Sepolia end-to-end testing with deployed contracts and real testnet transactions.

## Local development

Requirements: Node.js 22 or newer and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set the Supabase project URL and publishable key in `.env.local`. Set `NEXT_PUBLIC_MINTOS_FACTORY_ADDRESS` only after the factory has been deployed and verified on Base Sepolia. Until then, the creation form remains safely disabled. Never expose a Supabase service-role key, wallet private key or seed phrase in browser code.

Useful checks:

```bash
npm run typecheck
npm run test:simulator
npm run lint
npm run build
```

## Browser-assisted Base Sepolia factory deployment (mobile-friendly)

The `/testnet-deploy` page can deploy the factory directly through the connected wallet, without a thirdweb secret key or exposing a wallet private key. CI compiles the Solidity factory with Foundry and exports only its ABI and creation bytecode to `lib/generated/mintos-factory.json`; on feature-branch pushes, CI commits the generated artifact after the full verification and build steps succeed.

1. Wait for the MintOS CI run to pass and for the generated artifact commit to appear on the same feature branch.
2. Open the app's `/testnet-deploy` route in the Codespaces preview.
3. Connect the explicitly approved MetaMask wallet and confirm Base Sepolia (chain ID 84532).
4. Review the preflight gas estimate and wallet balance. The page refuses a deployment if the wallet or chain is wrong or the estimated balance is insufficient.
5. Only if the displayed configuration is correct, choose Deploy and review the transaction in MetaMask. The constructor is fixed to a 5 ETH virtual reserve and the approved wallet as fee recipient.
6. The page waits for confirmation and verifies the deployed bytecode, virtual reserve, fee recipient, 1% fee and 10 ETH graduation target directly on-chain.

This page is strictly Base Sepolia-only. It is not a mainnet deployment path. Do not sign if MetaMask shows any other network, wallet, or unexpected transaction. The 0.01 ETH test wallet balance is not guaranteed to cover deployment gas; the page estimates the required amount first.

## Base Sepolia factory deployment (manual, testnet only)

The repository includes a deployment script that refuses to run unless the connected chain ID is Base Sepolia (84532). It also requires the deployer address and fee recipient to match exactly. It deploys the configured factory and trading vault system. This is testnet-only; DEX graduation and LP locking are not yet implemented.

1. Install Foundry and create an encrypted local keystore account with `cast wallet import mintos-testnet-deployer`. Import the wallet locally; never paste its private key or recovery phrase into chat or repository files.
2. Fund that account with Base Sepolia ETH from a testnet faucet.
3. Export the public wallet address as both `MINTOS_DEPLOYER_ADDRESS` and `MINTOS_FEE_RECIPIENT`. They must both be the approved MetaMask address. Set `BASE_SEPOLIA_RPC_URL` in your local shell. The deployment script fixes the approved initial virtual ETH reserve at 5 ETH (5e18 wei); the factory also fixes the 10 ETH net graduation target and 1% trading fee. These are testnet settings only.
4. From the repository root, run:

```bash
forge script contracts/script/DeployMintOS.s.sol:DeployMintOS --rpc-url "$BASE_SEPOLIA_RPC_URL" --account mintos-testnet-deployer --sender "$MINTOS_DEPLOYER_ADDRESS" --broadcast
```

5. Record the deployed factory address from the transaction receipt, verify the factory on BaseScan, and independently confirm its bytecode and ownership-free configuration.
6. Only then set `NEXT_PUBLIC_MINTOS_FACTORY_ADDRESS` in the web app's deployment environment and redeploy the frontend.

This script is not a mainnet deployment path. Never paste a private key or seed phrase into chat, source code, or frontend environment variables. Do not deploy until the testnet account and RPC are intentionally configured.

## Architecture

- **Web:** Next.js App Router, React, Wagmi and viem.
- **Data:** Supabase Postgres stores indexed projections; the blockchain remains authoritative for token ownership, balances, reserves, trades and graduation.
- **Contracts:** non-upgradeable Solidity token factory, ERC-20 and configurable bonding-curve vault; DEX graduation and LP lock remain future work.
- **Indexing:** trusted chain indexer verifies receipts and logs before updating marketplace projections.
- **Networks:** Base and BNB share EVM tooling but require separate deployments; Solana requires its own program and transaction adapter.

## Economic model — research only

The simulator uses integer arithmetic and virtual reserves. It is not production contract code and must not be used to quote or submit live trades.

The initial Base Sepolia test configuration is a 5 ETH virtual ETH reserve and a 10 ETH net graduation target. Mainnet economics, DEX choice, LP lock mechanism and unpaired-token treatment remain open. No mainnet economics are approved. The token amount paired with ETH must preserve the terminal curve price. Any unpaired token inventory requires an explicit, disclosed burn or lock policy.

## Security and release gates

1. Unit, fuzz, invariant and integration tests.
2. Verify fee accounting, reserve solvency, rounding and reentrancy protections.
3. Test DEX pool initialization and LP position locking.
4. Independent smart-contract security review.
5. Base Sepolia end-to-end testing.
6. Mainnet deployment only after explicit approval.

## Base Sepolia launch indexer

The launch indexer is intentionally read-only against the chain and writes only the public token projection in Supabase. It indexes factory `TokenCreated` events after the configured deployment block, waits for confirmations, scans bounded block ranges, and checkpoints progress. Duplicate events are ignored by the database unique key, so reruns do not overwrite moderator visibility decisions.

Required GitHub Actions configuration (add only after the factory has been deployed and verified):
- Secrets: `BASE_SEPOLIA_RPC_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
- Repository variables: `MINTOS_FACTORY_ADDRESS`, `MINTOS_INDEXER_START_BLOCK` (the factory deployment block).

Optional runtime tuning: `MINTOS_INDEXER_CONFIRMATIONS` (default 5), `MINTOS_INDEXER_CHUNK_SIZE` (default 1,000 blocks), and `MINTOS_INDEXER_MAX_BLOCKS_PER_RUN` (default 10,000 blocks).

Run locally with `npm run indexer:base` after exporting those variables. The GitHub Actions workflow can be started manually; its scheduled five-minute runs become active when the workflow is present on the repository's default branch. If configuration is missing, it exits safely without contacting the chain or database. Never put the service-role key in a `NEXT_PUBLIC_*` variable or commit it to the repository.
