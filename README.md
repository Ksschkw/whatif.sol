# WhatIf.sol

> **Is that token safe to swap? Check first, in plain words.**

WhatIf.sol turns live CoinGecko and Solana data into four plain-English consumer simulations you can play with on desktop or mobile before you spend a cent.

- **Live app:** [whatifsol.vercel.app/?sandbox=1](https://whatifsol.vercel.app/?sandbox=1) (no sign-up)
- **2:30 interactive tour:** [whatifsol.vercel.app/?demo=1](https://whatifsol.vercel.app/?demo=1)
- **Repository:** [github.com/Ksschkw/whatif.sol](https://github.com/Ksschkw/whatif.sol)
- **Track:** CoinGecko Long Tail Hackathon — Consumer Apps
- **Base project:** Forked from [GunroarCannon/playbook](https://github.com/GunroarCannon/playbook) (`@therealgunroar`, Walrus Session 8 winner) — extended with all Solana, CoinGecko, AI tool, and UX features below from **1 Dec onwards**.
- **Data attribution:** Powered by [CoinGecko API](https://www.coingecko.com/en/api) and Solana mainnet RPC.

---

## What Was Built from 1 Dec Onwards (Hackathon Changelog)

> Full commit-by-commit technical breakdown: **[`CHANGELOG_HACKATHON.md`](CHANGELOG_HACKATHON.md)**

Because WhatIf.sol builds on an open-source foundation (`Playbook`), everything listed below was engineered specifically from **1 Dec onwards** as a clearly separated Solana consumer layer:

| Date / Milestone | New Features Built from 1 Dec | Key Files |
| :--- | :--- | :--- |
| **Core Architecture & Resilience** | 5-layer backend with circuit breakers, timeouts, bounded jittered retries, rate limiting, SSRF/base58 validation, and secret-redacted logs + `arch-check` guardrails & 44 tests. | `src/core/`, `src/middleware/`, `src/schemas/`, `tests/` |
| **4 Consumer Solana Workbenches** | Replaced generic sims with 4 plain-English Solana checks: **Pre-Swap Check** (slippage + rug risk), **LP vs. Holding** (fees vs. IL), **Wallet Crash Test**, and **Pay Any Token & RWAs**. Added **Picture / Graph** toggle and click-to-type exact dial inputs. | `public/sims/solana_*.html`, `public/sims/solana_kit.js`, `src/lib/sims.ts`, `src/components/Controls.tsx` |
| **CoinGecko Live Data + Price Motion** | Added server-side CoinGecko search, token browser (`trending` / `top`), pool OHLCV volatility, wallet balances, live FX rates, RWA markets, and **48h hourly Price Speed & Acceleration** alerts. | `src/crud/coingecko_market_crud.ts`, `src/models/entities/price_motion_model.ts`, `src/app/api/solana/*` |
| **Solana RPC, Multi-Wallet & Blinks** | Direct SPL/Token-2022 JSON-RPC inspection (Mint/Freeze authority + Top-10 holders), read-only Phantom/Solflare wallet auto-discovery, and shareable **Solana Actions / Blinks** building unsigned SPL Memo safety receipts. | `src/crud/solana_rpc_crud.ts`, `src/lib/solana-wallets.ts`, `src/app/actions.json/`, `src/app/api/actions/token-check/` |
| **Live-Token AI Agent Tools** | Added 4 autonomous CoinGecko + Solana RPC chat tools (`inspect_solana_token`, `fetch_pool_ohlcv`, `quote_fiat_or_rwa`, `inspect_wallet_exposure`) + `/api/agent` endpoint so chat knows your loaded token and sets dials automatically. | `src/lib/agent-tools.ts`, `src/app/api/agent/`, `src/app/api/chat/` |
| **My Checks & Rebrand UX** | Account-saved **My checks** rules/results (Postgres + local JSON fallback), `LIVE`/`SAMPLE` data labels, plain-English **2:30 Interactive Tour** (`?demo=1`) with 5 bespoke watercolor/ink artworks, and mobile responsive UI. | `src/components/SolanaLiveBar.tsx`, `src/components/DemoDirector.tsx`, `public/demo/*.jpg` |

---

## Screenshots

| Desktop Workbench & AI Agent | Animated 2:30 Demo Storyboard |
| :---: | :---: |
| ![Workbench](docs/screenshots/whatif-workbench.png) | ![LP Balance Scale Storyboard](docs/screenshots/whatif-demo-director.png) |

| LP vs Holding (Mobile `390px`) | Pay Any Token Live FX (Mobile `390px`) |
| :---: | :---: |
| ![LP check on mobile](docs/screenshots/whatif-lp-mobile.png) | ![Pay Any Token checkout on mobile](docs/screenshots/whatif-rwa-mobile.png) |

---

## The Four Checks

| Check | The question it answers | Live data |
| :--- | :--- | :--- |
| **Pre-swap check** *(opens first)* | "If I buy this, can I sell it again, what will it cost me, and is the price drop speeding up?" | Pool depth, top holders, 24h buys/sells & 48h hourly velocity (CoinGecko); mint & freeze authorities (Solana RPC) |
| **LP vs just holding** | "Do pool fees beat simply holding if SOL drops 35%?" | Pool TVL, 24h volume & 30-day OHLCV volatility (CoinGecko) |
| **Wallet crash test** | "If the market drops, does my real wallet stay above the floor I need?" | Wallet balances & spot prices (CoinGecko + Solana RPC) |
| **Pay any token & RWAs** | "What does a EUR/GBP/NGN invoice cost in USDC, and how do tokenized stocks compare?" | Live USDC fiat FX (`/simple/price`) & RWA markets (CoinGecko) |

Every lookup labels numbers **`LIVE`** or **`SAMPLE`** with a **"Data from"** bar citing the exact endpoint and timestamp. Tell chat a rule once (`"never swap into a pool under $50k"`), and **My checks** enforces it on every future check.

---

## How CoinGecko API is Used

All requests run server-side in [`src/crud/coingecko_market_crud.ts`](src/crud/coingecko_market_crud.ts) behind circuit breakers and response caching:

| Feature | CoinGecko Endpoint |
| :--- | :--- |
| Search by name or ticker | `GET /onchain/search/pools?network=solana` |
| Trending & top Solana pools | `GET /onchain/networks/solana/trending_pools` & `/pools` |
| Pool depth, composition & 48h velocity | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` & `/ohlcv/hour` |
| Holder concentration & GT score | `GET /onchain/networks/solana/tokens/{address}/top_holders` & `/info` |
| LP fees & 30d volatility | `GET /onchain/networks/solana/pools/{pool}/ohlcv/day` |
| Wallet holdings & spot prices | `GET /onchain/wallets/{address}/balances` & `/simple/token_price/solana` |
| Checkout FX (`EUR, GBP, CAD, AUD, MYR, NGN, PHP`) | `GET /simple/price` |
| Tokenized stocks & RWAs | `GET /rwas/markets` (falls back to `/coins/markets?category=tokenized-stock`) |

**Key tiers & fallback:** Supports free Demo API (`COINGECKO_API_TIER=demo`) and Pro/Analyst API (`COINGECKO_API_TIER=pro`), and degrades gracefully to keyless GeckoTerminal (`by CoinGecko`) when `COINGECKO_API_KEY` is omitted. Visible **CoinGecko attribution** is shown in the live data strip, landing footer, Tour, and Settings modal.

---

## How Solana is Used

1. **Direct Solana Mainnet JSON-RPC ([`src/crud/solana_rpc_crud.ts`](src/crud/solana_rpc_crud.ts)):**
   - `getAccountInfo` (`jsonParsed`) verifies live SPL Mint Authority and Freeze Authority status.
   - `getTokenLargestAccounts` computes real onchain Top-10 holder concentration.
   - `getBalance` & `getParsedTokenAccountsByOwner` read native SOL, SPL Token, and Token-2022 balances.
2. **Multi-Wallet Read-Only Connect ([`src/lib/solana-wallets.ts`](src/lib/solana-wallets.ts)):**
   - Auto-discovers Phantom, Solflare, Backpack, and standard Solana wallet providers read-only to load holdings into simulations without requesting signatures.
3. **Solana Actions / Blinks ([`src/app/actions.json/`](src/app/actions.json/route.ts), [`src/app/api/actions/token-check/`](src/app/api/actions/token-check/route.ts)):**
   - Exposes shareable `/api/actions/token-check` endpoints returning pre-swap verdicts and valid unsigned SPL Memo safety-attestation transactions (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`), persisted idempotently in Postgres (`safety_attestations`) or local storage.

---

## Run Locally

Requires Node.js `20.9+` and `pnpm`. Zero database required locally (stores JSON safely in `.data/`; set `DATABASE_URL` to a Postgres connection string in production so My checks and Blink receipts persist across restarts).

```bash
git clone https://github.com/Ksschkw/whatif.sol.git
cd whatif.sol
pnpm install
cp .env.example .env.local   # add COINGECKO_API_KEY, AUTH_SECRET, optional GROQ_API_KEY
pnpm dev                     # http://localhost:3000/?sandbox=1
pnpm test                    # architecture checks + 44 automated tests
pnpm build
```

See [`.env.example`](.env.example) for all optional environment variables (no real keys are ever committed).

---

## Layout

```text
src/crud/        CoinGecko & Solana RPC clients (timeouts, retries, circuit breakers)
src/services/    Token safety, pool simulation, wallet digest & Blink services
src/app/api/     Solana routes, Blinks, autonomous /api/agent & streaming chat
src/components/  Workbench, Picture/Graph switch, Live Bar, Chat, Demo Tour
public/sims/     The four HTML5 canvas benches (solana_kit.js shared layout)
public/demo/     Custom graph-paper editorial illustrations
```

---

## License

MIT. Icons by [Font Awesome Free](https://fontawesome.com) (CC BY 4.0). Built on [Playbook](https://github.com/GunroarCannon/playbook) and extended for Solana from 1 Dec onwards.
