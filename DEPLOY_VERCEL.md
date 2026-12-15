# Deploying WhatIf.sol to Vercel -- Complete Environment & API Keys Guide

WhatIf.sol is built on Next.js 16 + React 19 and runs cleanly on Vercel. Every environment variable is read cleanly at runtime, and every third-party integration degrades gracefully if an optional key is unset.

---

## 1. Environment Variables Summary (Copy-Paste Reference for Vercel)

In your Vercel Project -> **Settings -> Environment Variables**, configure these:

| Variable | Required? | Recommended Value / How to Get |
| --- | --- | --- |
| `AUTH_SECRET` | **Required** | Random 32+ byte hex secret. Run `openssl rand -hex 32` locally and paste it. Needed for signed session cookies. |
| `GROQ_API_KEY` | **Strongly Recommended** | Free tier key from [console.groq.com/keys](https://console.groq.com/keys) (`gsk_...`). Powers the interactive "Ask Why" + "Build Custom Bench" AI chat. (Note: the **Watch 2:45 Demo** button works even without a key, using pre-populated simulation responses.) |
| `LLM_PROVIDER` | Recommended | `groq` (matches `.env.example`; also supports `openrouter` or `openai-compatible`). |
| `LLM_MODEL` | Recommended | `qwen/qwen3.8-27b` (or `llama-3.3-70b-versatile` on Groq). |
| `DATABASE_URL` | **Required for multi-user persistence** | Serverless Postgres connection string from Vercel Storage -> **Neon Postgres** (recommended) or any Neon project URL. Without `DATABASE_URL` on serverless Vercel, ephemeral `.data/` JSON files reset between cold starts. |
| `COINGECKO_API_KEY` | Optional (Pro / Analyst / Demo) | From [coingecko.com/en/developers/dashboard](https://www.coingecko.com/en/developers/dashboard). Leave blank if you do not have a paid key -- WhatIf.sol automatically falls back to public GeckoTerminal + keyless CoinGecko `/simple/price` + live Solana JSON-RPC. |
| `COINGECKO_API_TIER` | Recommended | `pro` (if you add a Pro/Analyst key), `demo` (if using a free CoinGecko Demo key `CG-...` -> `api.coingecko.com/api/v3`), or leave unset/empty when keyless. |
| `SOLANA_RPC_URL` | Recommended | Default `https://api.mainnet-beta.solana.com` works out of the box. For zero rate-limits under judge load, create a free Helius ([dev.helius.xyz](https://dev.helius.xyz)) or QuickNode mainnet RPC URL and paste it here. |
| `SOLANA_CLUSTER` | Optional | `mainnet-beta` |
| `FEATURE_SOLANA_LIVE_ENRICHMENT` | Optional (default `true`) | `true` |
| `FEATURE_SOLANA_BLINKS` | Optional (default `true`) | `true` |
| `FEATURE_RWA_HEDGING` | Optional (default `true`) | `true` |
| `MEMWAL_ACCOUNT_ID` | Optional | From [memory.walrus.xyz](https://memory.walrus.xyz) -- enables server-backed cross-session Walrus Memory persistence. Without it, anonymous guest mode and local storage rules still work cleanly. |
| `MEMWAL_PRIVATE_KEY` | Optional | From [memory.walrus.xyz](https://memory.walrus.xyz) -- paired with `MEMWAL_ACCOUNT_ID`. |
| `MEMWAL_SERVER_URL` | Optional | `https://relayer.memory.walrus.xyz` |

---

## 2. Step-by-Step Guide to Obtaining Keys (All Free Tiers Supported)

### A. Generate `AUTH_SECRET` (30 seconds)
Run in any terminal:
```bash
openssl rand -hex 32
```
Paste the resulting 64-character hex string into Vercel as `AUTH_SECRET`.

### B. Get `GROQ_API_KEY` (Free Developer Tier, 1 minute)
1. Sign up at [console.groq.com](https://console.groq.com).
2. Open **API Keys -> Create API Key**.
3. Copy the key (`gsk_...`) into Vercel as `GROQ_API_KEY`, and set `LLM_PROVIDER=groq` and `LLM_MODEL=qwen/qwen3.8-27b`.

### C. Provision `DATABASE_URL` with Neon on Vercel (Free Hobby Tier, 2 minutes)
1. In your Vercel Project dashboard, click the **Storage** tab -> **Browse Marketplace -> Neon**.
2. Create a free Postgres database and click **Connect to Project**.
3. Vercel automatically injects `DATABASE_URL` into your Production and Preview environments.

### D. CoinGecko API Key Strategy (`COINGECKO_API_KEY`)
WhatIf.sol is engineered to run against CoinGecko Pro/Analyst endpoints FIRST when a key is configured, and gracefully fall back when keyless:
- **Option 1 (Free CoinGecko Demo Key -- zero spend):**
  Register a free Developer Demo account at [coingecko.com/en/developers/dashboard](https://www.coingecko.com/en/developers/dashboard), create a Demo API key, and set:
  - `COINGECKO_API_KEY=<your-demo-key>`
  - `COINGECKO_API_TIER=demo`
- **Option 2 (Pro / Analyst Key):**
  If a judge or user drops in a Pro/Analyst key (`x-cg-pro-api-key`), set:
  - `COINGECKO_API_KEY=<your-pro-key>`
  - `COINGECKO_API_TIER=pro`
- **Option 3 (Keyless Graceful Fallback):**
  Leave `COINGECKO_API_KEY=` blank. Requests route safely through GeckoTerminal v2 + keyless CoinGecko `/simple/price` + live Solana JSON-RPC, clearly tagged with `sourceTier: "public_fallback"`.

### E. Dedicated Solana RPC (`SOLANA_RPC_URL`) -- Free Upgrade Recommended
Public `https://api.mainnet-beta.solana.com` works immediately, but rate-limits bursts. To guarantee instant mint/freeze authority & wallet balance lookups for hackathon judges:
1. Sign up free at [dev.helius.xyz](https://dev.helius.xyz).
2. Copy your Mainnet RPC URL (`https://mainnet.helius-rpc.com/?api-key=...`).
3. Set `SOLANA_RPC_URL` in Vercel to that URL.

---

## 3. Deploying on Vercel

1. Push `Ksschkw/playbook` (`main` branch) to GitHub.
2. In Vercel, click **Add New... -> Project** and import `Ksschkw/playbook`.
3. Keep the default Next.js framework preset (`pnpm install`, `pnpm build`).
4. Paste the Environment Variables above for **Production** (and Preview if desired).
5. Click **Deploy**.
6. Once deployed, verify these live endpoints right in your browser:
   - `https://<your-app>.vercel.app/` -- WhatIf.sol landing page + Watch 2:45 Demo
   - `https://<your-app>.vercel.app/actions.json` -- Solana Actions discovery manifest
   - `https://<your-app>.vercel.app/api/solana/token-search?query=bonk` -- CoinGecko token/pool search
   - `https://<your-app>.vercel.app/api/solana/fiat-rates` -- Live CoinGecko USDC fiat FX rates
   - `https://<your-app>.vercel.app/api/actions/token-check?token=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN` -- Solana Blink card

---

## 4. Security Checklist Before Submission

- Confirm `.env` and `.env.local` are **not tracked** (`git status`).
- Never paste real `GROQ_API_KEY`, `COINGECKO_API_KEY`, `AUTH_SECRET`, or `MEMWAL_PRIVATE_KEY` values into `README.md` or commits.
- Run `pnpm test` locally before pushing -- `scripts/arch-check.mjs` automatically scans all source files for accidental secret patterns.
