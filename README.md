# MintOS — Solana Mainnet

A lightweight installable PWA for Solana SPL token launches, Jupiter swaps, and a live token directory.

## Setup
```bash
npm install
cp .env.example .env.local
npm run dev
```

Set the Supabase project URL and publishable/anon key in `.env.local`. Apply the SQL migration in `supabase/migrations`.

## Build and deploy
```bash
npm run build
npx wrangler deploy
```

Cloudflare Worker static assets are served from `dist`. No server framework or separate indexer is required for the first lightweight release.

## Mainnet safety
Token creation submits a real Solana Mainnet transaction and costs SOL. Test with a small-value wallet first. Jupiter quotes/swaps are provided by the Jupiter V6 API. Do not use a wallet seed phrase or private key in this app.
