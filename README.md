# WhatIf.sol

> **Test any Solana swap, LP position, FX checkout, or wallet crash before you spend a cent.**

- **Live App (Zero Sign-Up):** [https://whatifsol.vercel.app/?sandbox=1](https://whatifsol.vercel.app/?sandbox=1)
- **Interactive 2:30 Tour:** [https://whatifsol.vercel.app/?demo=1](https://whatifsol.vercel.app/?demo=1)
- **Hackathon Track:** CoinGecko Long Tail Hackathon — Consumer Apps
- **Repository:** [https://github.com/Ksschkw/whatif.sol](https://github.com/Ksschkw/whatif.sol)
- **Data Attribution:** Powered by [CoinGecko API](https://www.coingecko.com/en/api)

---

## Screenshots

| Desktop Workbench & AI Agent Pipeline | Interactive 2:30 Demo Storyboard |
| :---: | :---: |
| ![WhatIf.sol Desktop Workbench](docs/screenshots/whatif-workbench.png) | ![WhatIf.sol LP Balance Scale Demo Scene](docs/screenshots/whatif-demo-director.png) |

| Mobile LP vs Holding Stress Test | Mobile Live CoinGecko FX Settlement |
| :---: | :---: |
| ![WhatIf.sol Mobile LP Stress Test](docs/screenshots/whatif-lp-mobile.png) | ![WhatIf.sol Mobile Pay Any Token Checkout](docs/screenshots/whatif-rwa-mobile.png) |

---

## Why WhatIf.sol? (The Consumer Problem)

Everyday Solana users face four real-world problems hidden behind noisy ten-tab dashboards and raw explorer hex:

1. **Blind Swaps & Rug Traps:** A group-chat ticker looks harmless until thin pool liquidity creates 14% slippage or an active SPL freeze authority locks sells.
2. **LP Guesswork:** Providing 50/50 liquidity on Raydium/Orca raises a plain question: *if SOL drops 35%, do trading fees still beat impermanent loss?*
3. **Cross-Currency Spending & Crash Risk:** Paying merchant invoices (`EUR`, `GBP`, `CAD`, `AUD`, `MYR`, `NGN`, `PHP`) into USDC or comparing crypto drawdowns against tokenized treasuries/stocks (RWAs) normally requires manual spreadsheets.
4. **Wallet Fragility & Amnesia:** Users rarely know how a 35% market drop affects their mixed wallet vs. their personal comfort floor, and standard chat bots forget personal risk rules on reload.

WhatIf.sol separates **AI reasoning & live market discovery** from **deterministic browser math** — snapping physical dials to real CoinGecko & Solana RPC data and remembering user safety rules across devices with Walrus Memory.

---

## What Was Built from 1 Dec Onwards

WhatIf.sol extends [Playbook](https://github.com/GunroarCannon/playbook) (Walrus Session 8 winner by [@therealgunroar](https://github.com/GunroarCannon)) with an isolated, layered Solana consumer architecture built from **1 Dec onwards**:

1. **Four Consumer Solana Simulation Workbenches (`public/sims/solana_*.html`, `src/lib/sims.ts`):**
   - `solana_preswap` (**Pre-Swap Safety Check**): Tests AMM slippage against live CoinGecko pool depth, top-10 holder concentration, 24h sell pressure, pool age, and SPL mint/freeze authorities.
   - `solana_lp` (**LP vs. Just Holding**): Compares projected 50/50 DEX fee income against impermanent loss using live TVL, 24h volume, and 30-day OHLCV volatility.
   - `solana_wallet` (**Wallet Crash & Digest**): Connects Phantom/Solflare (or pasted wallet address) to evaluate stablecoins, SOL, and long-tail SPL tokens against market shocks and a user-set dollar floor.
   - `solana_rwa` (**Pay Any Token & RWAs**): Quotes fiat-denominated checkouts (`EUR`, `GBP`, `CAD`, `AUD`, `MYR`, `NGN`, `PHP` -> USDC) using live CoinGecko FX and checks token pool liquidity; includes an RWA crash hedge simulator.
2. **Five-Layer CoinGecko + Solana RPC Backend (`src/models/`, `src/schemas/`, `src/crud/`, `src/services/`, `src/routers/`, `src/core/`, `src/middleware/`):**
   - Resilient HTTP/RPC clients with timeouts, circuit breakers, bounded retries with jitter, rate limiting, and log redaction.
   - Routes: `/api/solana/token-search`, `/api/solana/token-check`, `/api/solana/pool-check`, `/api/solana/wallet-digest`, `/api/solana/rwa-markets`, `/api/solana/fiat-rates`.
3. **Autonomous CoinGecko & Solana AI Agent Tools (`src/lib/agent-tools.ts`, `src/app/api/agent/route.ts`, `src/app/api/chat/route.ts`):**
   - Registered 4 live agent tools (`inspect_solana_token`, `fetch_pool_ohlcv`, `quote_fiat_or_rwa`, `inspect_wallet_exposure`) plus natural-language autopilot execution (`POST /api/agent`) that fetches real market/onchain figures, snaps workbench dials, runs simulations, and stores user rules.
4. **Solana Actions / Blinks & Live Wallet UX (`src/app/actions.json/`, `src/app/api/actions/token-check/`, `src/components/SolanaLiveBar.tsx`):**
   - Shareable Blink links serving live token risk verdicts and generating unsigned SPL Memo safety-attestation transactions.
5. **Custom Editorial Illustrations, Mobile Polish & `2:30` Zero-Click Demo Director (`src/components/DemoDirector.tsx`, `src/components/DemoScenes.tsx`, `public/brand/whatif-logo.jpg`, `public/demo/*.jpg`):**
   - Built-in interactive 15-scene product tour (`?demo=1`), bespoke ink-editorial visuals, universal Back navigation, and full mobile (`390x844`) responsive layout.

---

## How CoinGecko API Is Used

All market discovery, pool analytics, historical volatility, wallet valuation, RWA comparisons, and fiat conversions run server-side through `src/crud/coingecko_market_crud.ts`:

| Capability | CoinGecko Endpoint | Driven Feature |
| :--- | :--- | :--- |
| Plain-English Search | `GET /onchain/search/pools?query=...&network=solana` | Instant ticker/name lookup (`bonk`, `jup`, mints) |
| Pool Liquidity & Composition | `GET /onchain/networks/solana/tokens/{address}?include=top_pools,composition` | Pre-Swap depth & pool maturity |
| Holder Concentration & GT Score | `GET /onchain/networks/solana/tokens/{address}/info` & `/top_holders` | Whale top-10 share & rug scoring |
| 30d OHLCV & Volume | `GET /onchain/networks/solana/pools/{pool}/ohlcv/day` & `/pools` | LP vs Holding fee APR & volatility |
| Live Checkout FX | `GET /simple/price` (`eur,gbp,cad,aud,myr,ngn,php`) | Pay Any Token merchant USDC quotes |
| Tokenized Stocks & T-Bills | `GET /rwas/markets` | RWA crash hedge comparisons |
| Wallet Balances & Spot Prices | `GET /onchain/wallets/{address}/balances` + `/simple/token_price/solana` | Wallet Crash & Digest breakdown |

- Supports CoinGecko Pro/Analyst (`COINGECKO_API_KEY` + `COINGECKO_API_TIER=pro`) and Demo (`COINGECKO_API_TIER=demo`), falling back cleanly to public GeckoTerminal (`api.geckoterminal.com/api/v2`) and public CoinGecko `/simple/price` when no key is configured.
- Visible attribution (**Powered by CoinGecko API** with link) is rendered on the live Solana bar, Demo Director, Settings modal, and landing footer.

---

## How Solana Is Used

1. **Direct Solana Mainnet JSON-RPC (`src/crud/solana_rpc_crud.ts`):**
   - `getAccountInfo` (`jsonParsed`) verifies SPL Mint Authority and Freeze Authority status in real time.
   - `getTokenLargestAccounts` verifies onchain top-10 holder concentration.
   - `getBalance` and `getParsedTokenAccountsByOwner` read SOL, SPL Token, and Token-2022 balances.
2. **Wallet Connect (`src/components/SolanaLiveBar.tsx`):**
   - Connects Phantom or Solflare wallets directly in the browser to load live portfolio exposure into `Wallet Crash & Digest`.
3. **Solana Actions / Blinks (`src/app/actions.json/route.ts`, `src/app/api/actions/token-check/route.ts`):**
   - Exposes `GET`/`POST` Solana Action endpoints returning human-readable safety verdicts and constructing valid base64 unsigned SPL Memo (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) transactions ready for wallet signing.

---

## Run Locally

Requirements: Node.js 20.9+ and `pnpm`. Zero external database required out of the box.

```bash
git clone https://github.com/Ksschkw/whatif.sol.git
cd whatif.sol
pnpm install
cp .env.example .env.local
```

Configure optional keys in `.env.local` (never commit `.env*`):

| Variable | Purpose |
| :--- | :--- |
| `COINGECKO_API_KEY` | Optional Pro/Analyst or Demo key (`COINGECKO_API_TIER=pro` or `demo`). Uses public fallback if omitted. |
| `SOLANA_RPC_URL` | Solana JSON-RPC URL (defaults to `https://api.mainnet-beta.solana.com`). |
| `GROQ_API_KEY` | Optional LLM key for open-ended custom simulation generation (`qwen/qwen3.8-27b`). Live CoinGecko/Solana agent routes work out of the box even without it. |
| `MEMWAL_ACCOUNT_ID` / `MEMWAL_PRIVATE_KEY` | Optional [Walrus Memory](https://memory.walrus.xyz) credentials for persistent onchain session storage. |
| `AUTH_SECRET` | Random hex secret (`openssl rand -hex 32`) for session tokens when signing in. |

```bash
pnpm dev    # Start locally at http://localhost:3000
pnpm test   # Run architecture checks + unit/service/router tests (36/36)
pnpm build  # Verify production build
```

Open `http://localhost:3000/?sandbox=1` for instant zero-login access, or `http://localhost:3000/?demo=1` for the interactive `2:30` tour.

---

## Project Layout

```text
src/
├── app/api/solana/        # Market, pool OHLCV, FX, RWA & wallet digest APIs
├── app/api/actions/       # Solana Actions / Blinks handler (SPL Memo safety receipt)
├── app/api/agent/         # Autonomous multi-step CoinGecko + Solana RPC agent endpoint
├── core/                  # Config, circuit breakers, SSRF/input security, DI container
├── crud/                  # CoinGecko Market API + Solana JSON-RPC clients
├── domain/ & models/      # Pure market/risk entities & deterministic invariants
├── services/ & routers/   # TokenSafety, PoolSimulation, WalletDigest & Blink services
├── components/            # Workbench UI, DemoDirector, DemoScenes, ChatPanel, SolanaLiveBar
public/
├── brand/ & demo/         # Generated WhatIf.sol logo and editorial illustrations
└── sims/                  # Deterministic HTML5 canvas simulation sandboxes
```

---

## License

MIT. Icons by [Font Awesome Free](https://fontawesome.com) (CC BY 4.0). Built upon Playbook (Walrus Session 8) and extended with live Solana & CoinGecko consumer intelligence from 1 Dec onwards.
