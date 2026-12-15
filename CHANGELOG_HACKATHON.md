# Hackathon Changelog (Built from 1 Dec Onwards)

**Project:** WhatIf.sol
**Track:** Consumer Apps (CoinGecko Long Tail Hackathon)
**Repository:** `https://github.com/Ksschkw/whatif.sol`
**Base Repository:** Forked from `GunroarCannon/playbook` by `@therealgunroar` (Walrus Session 8 winner)

Every feature listed below was added after 1 Dec as a distinct, layered extension for the CoinGecko Long Tail Hackathon.

## Commit Log Summary

### 1. Core Resilience, Security, Middleware, and Automated Checks
- Added centralized configuration and typed environment feature flags (`FEATURE_SOLANA_LIVE_ENRICHMENT`, `FEATURE_SOLANA_BLINKS`, `FEATURE_RWA_HEDGING`) in `src/core/config.ts`.
- Added structured domain error hierarchy (`ValidationError`, `NotFoundError`, `RateLimitExceededError`, `OutboundUnavailableError`) separating internal diagnostics from non-revealing user responses via correlation IDs in `src/core/errors.ts`.
- Added structured JSON logger with key- and pattern-based secret redaction (`src/core/logging.ts`) and SSRF/base58 address validation + audit trail (`src/core/security.ts`).
- Added outbound resilience policy (`OutboundDependencyPolicy` in `src/core/resilience.ts`) providing circuit breakers, timeouts, bulkheads, jittered retries, and typed fallbacks.
- Added HTTP transport middleware (`src/middleware/*`) for correlation IDs, security headers, Solana Actions CORS headers, fixed-window rate limiting, and error mapping.
- Added `scripts/arch-check.mjs` and `.dependency-cruiser.cjs` enforcing strict inward layer dependencies, ASCII-only hygiene, banned identifier/phrase checks, and secret scanning.
- Updated `.env.example` with CoinGecko, Solana RPC, and feature flag variables (zero real keys committed).

### 2. CoinGecko API + Solana RPC Vertical Slices & Blinks
- Added domain models and deterministic invariants (`src/models/entities/*`) for pre-swap safety checks, 50/50 LP impermanent loss vs. fees, wallet allocation digests, and Solana Action Blinks.
- Added strict Zod boundary schemas (`src/schemas/*`) with explicit bounds, unknown-key rejection, and worst-case input handling.
- Added `src/crud/coingecko_market_crud.ts` implementing CoinGecko Pro/Analyst endpoints (`/onchain/networks/solana/tokens/{address}`, `/info`, `/top_holders`, `/pools`, `/ohlcv/day`, `/onchain/wallets/{address}/balances`, `/pnl`, `/rwas/markets`, `/simple/price`, `/simple/token_price/solana`) with Demo tier and public GeckoTerminal fallback.
- Added `src/crud/solana_rpc_crud.ts` for direct Solana JSON-RPC (`getAccountInfo` for mint/freeze authorities, `getTokenLargestAccounts`, `getBalance`, `getParsedTokenAccountsByOwner` for SPL & Token-2022, and `getLatestBlockhash`).
- Added `src/crud/wallet_snapshot_crud.ts` for idempotent safety attestation persistence.
- Added services (`src/services/*`), transport routers (`src/routers/*`), composition root (`src/core/container.ts`), and Next.js API adapters:
  - `/api/solana/token-check`
  - `/api/solana/pool-check`
  - `/api/solana/wallet-digest`
  - `/api/solana/rwa-markets`
  - `/api/actions/token-check` and `/actions.json` (Solana Actions / Blinks building unsigned SPL Memo transactions).
- Added 35 unit and router contract tests across `tests/` mirroring `src/`.

### 3. Four Consumer Solana Workbenches & Domain Prompts
- Added four deterministic HTML5 canvas simulations in `public/sims/`:
  - `public/sims/solana_preswap.html` (Pre-Swap Safety Check)
  - `public/sims/solana_lp.html` (LP vs. Just Holding)
  - `public/sims/solana_wallet.html` (Wallet Crash & Digest)
  - `public/sims/solana_rwa.html` (Pay Any Token & RWAs)
- Added the `Solana & Long Tail` shelf as the default hero category in `src/lib/sims.ts`.
- Added Solana/DeFi constants card to `src/lib/sim-domains.ts` and plain-language Solana guidance to `src/lib/prompts.ts`.

### 4. Consumer Solana Frontend, Wallet Connect & CoinGecko Attribution
- Created `src/components/SolanaLiveBar.tsx` with Phantom/Solflare browser wallet connect, one-click sample tokens (`SOL`, `JUP`, `BONK`, `PYUSD`), live CoinGecko + Solana RPC dial auto-fill, Blink URL copy, and `Powered by CoinGecko API` attribution.
- Integrated `SolanaLiveBar` into `src/components/Workbench.tsx`, added Solana bench icons in `src/components/Doodles.tsx`, set `solana_preswap` as default bench + added Solana starter prompts in `src/components/App.tsx`, and added CoinGecko attribution to `src/components/Landing.tsx` and About settings.

### 5. WhatIf.sol Rebrand, Plain-English UX, Live CoinGecko FX & 2:30 Demo Director
- Added plain-English token name & ticker search (`GET /api/solana/token-search` via CoinGecko `/onchain/search/pools` with GeckoTerminal fallback) so everyday users can type `"bonk"` or `"jup"` instead of hunting contract addresses.
- Added live CoinGecko USDC-to-fiat conversion (`GET /api/solana/fiat-rates` across `EUR`, `GBP`, `CAD`, `AUD`, `MYR`, `NGN`, `PHP`) wired into `public/sims/solana_rwa.html` (`liveFxUsdPerUnit`) and `src/components/SolanaLiveBar.tsx`.
- Rebranded the full experience from Playbook to **WhatIf.sol** across `src/app/layout.tsx`, `src/components/Landing.tsx`, `src/components/App.tsx`, `src/components/Tour.tsx`, `src/components/Login.tsx`, and `src/lib/prompts.ts`, crediting `GunroarCannon/playbook` (`@therealgunroar`) and linking the base repository.
- Generated custom hand-drawn editorial artwork (`public/brand/whatif-logo.jpg`, `public/demo/gecko-guide.jpg`, `public/demo/rug-detective.jpg`) and replaced generic landing sections with Solana Pre-Swap, LP Reality Check, Wallet Shock, Checkout Slippage, and RWA Hedge visuals.
- Built an interactive 2:30 **Demo Director** (`src/components/DemoDirector.tsx`, `Watch 2:30 Demo` button) featuring animated cursor glide, live DOM spotlighting, pre-populated simulated AI chat callouts (works even without a live LLM key), and Pause/Play/Beat-jump/Clean Record (`H`) controls.
- Made Vercel serverless persistence work with zero external Postgres database (`DATABASE_URL` optional via `/tmp` fallback in `src/lib/db.ts` and `src/core/database.ts`).
- Verified full architecture check, code hygiene, secret scan, 35 tests (including break-the-code verification), TypeScript strict check, ESLint, and Next.js production build.

### 6. Solana-Only Focus, My Checks, Consistent Ink Style and Data Labels (15 Dec)
- Removed the 22 non-Solana benches and the shelf tabs; the Pre-swap check is now the first thing users see.
- Rewrote the four Solana benches for newcomers: each opens with one plain question and an everyday comparison (`public/sims/solana_kit.js`), with the reasoning in `docs/DESIGN_PHILOSOPHY.md`.
- Removed Walrus Memory. Saved rules and results now live in the app database as **My checks** (`src/lib/memory.ts`), applied to every later check.
- Redrew the landing and app pictures as theme-aware ink masks (`public/ink/*.png`, `InkArt` in `src/components/Doodles.tsx`) and replaced colour emoji with icons.
- Added a LIVE or SAMPLE badge and a "Data from" strip with CoinGecko attribution under every live lookup (`src/components/SolanaLiveBar.tsx`).
- 37 tests, architecture check, TypeScript and production build all pass.

### 7. Animated Scenes, a Simpler Home Page and Postgres-Only Storage in Production (15 Dec)
- Rebuilt the four Solana benches as animated sketch scenes in the Playbook style (people, coins, tanks, weather, a market stall, an exchange booth), each beside a checklist that lights up as the test plays. The math, params and results are unchanged.
- Added scene pieces to `public/sims/solana_kit.js` (`SK.frame`, `SK.checks`, `SK.flow`, `SK.gauge`, `SK.say` and more) and documented them in `docs/DESIGN_PHILOSOPHY.md`.
- Home page: a shorter, simpler opening; the real Pre-swap bench plays in the hero; a tabbed "See it happen" section runs all four benches live in place of line charts; icon pictures on the four check cards; a wall of sketch icons; the headline's wavy line slides as you scroll.
- Storage: with `DATABASE_URL` set on Vercel, a database error no longer falls back to a `/tmp` file that is lost on restart. Blink receipts moved from `/tmp` to a `safety_attestations` Postgres table. Added `/api/health`, which reports where data is saved without exposing secrets.

### 8. Price Speed Physics, Picture/Graph Toggle, Token Browser, Multi-Wallet & AI Agent Tour (15 Dec)
- Added 48-hour hourly **Price Speed & Acceleration** calculation (`src/models/entities/price_motion_model.ts`, `src/components/PriceMotionScene.tsx`) inside Pre-Swap Safety Check, alerting users when a token price drop is accelerating.
- Added a **Picture / Graph** toggle (`src/components/Workbench.tsx`, `public/sims/solana_kit.js`) across all four Solana benches plus click-to-type exact dial inputs (`src/components/Controls.tsx`).
- Added a trending/top Solana **Token Browser** (`GET /api/solana/token-browse`) and upgraded Phantom/Solflare multi-wallet auto-discovery (`src/lib/solana-wallets.ts`, `src/components/SolanaLiveBar.tsx`).
- Added live-token AI awareness and autonomous CoinGecko + Solana RPC tools (`src/lib/agent-tools.ts`, `POST /api/agent`, `POST /api/chat`).
- Rebuilt the interactive `2:30` Demo Tour (`src/components/DemoDirector.tsx`, `src/components/DemoScenes.tsx`, `?demo=1` & header **Tour** trigger) paired with bespoke graph-paper illustrations (`public/demo/*.jpg`, `public/brand/whatif-logo.jpg`).
- Verified architecture check, 44 automated tests, TypeScript check, ESLint, production build, and live `/?demo=1` deployment.

