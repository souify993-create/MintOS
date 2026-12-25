# MintOS Admin Moderation Security

## Current state

- `admin_wallets` has row-level security enabled.
- The initial schema grants public `SELECT` only on profiles, tokens, trades, and token stats. It does not grant public access to `admin_wallets`.
- Public token access is read-only and limited by the visible-listing policy.
- There is no public policy allowing updates to token rows.
- The indexer uses the Supabase service role and preserves existing listing decisions on duplicate launch events.

## Required authorization flow before moderation is enabled

1. The admin connects a Base wallet.
2. The server issues a cryptographically random, short-lived, single-use nonce.
3. The wallet signs a domain-bound message containing the nonce, chain, and requested action.
4. The server verifies the signature and checks the normalized wallet against `admin_wallets` for the Base chain and an allowed role.
5. The nonce is consumed atomically to prevent replay.
6. The server performs only the requested visibility update using a server-only Supabase service-role client.
7. Every moderation action is written to an append-only audit table with actor, token, previous visibility, new visibility, reason, and timestamp.

## Required safeguards

- Never expose the Supabase service-role key to browser code.
- Never trust a wallet address supplied by the browser without signature verification.
- Do not use a reusable signed message or timestamp-only challenge.
- Do not let moderators change token contract addresses, creator addresses, chain identity, or on-chain state.
- Hiding a listing must only change MintOS discovery visibility; it must not imply that the token or its ownership was changed on-chain.
- Keep moderation actions unavailable until at least one authorized Base admin wallet is provisioned through a trusted server-side process.
- Test unauthorized wallets, expired/replayed nonces, wrong-chain signatures, unknown tokens, and audit-log failures before enabling the UI.

## Not enabled yet

No admin wallet has been provisioned by this change. No moderation endpoint or UI is enabled. This document records the security requirements; it does not authorize or perform any moderation.
