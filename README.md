# WhatIf.sol -- a what-if Solana workbench powered by CoinGecko API

**Track:** CoinGecko Long Tail Hackathon -- Consumer Apps
**Repository:** [https://github.com/Ksschkw/playbook](https://github.com/Ksschkw/playbook)
**Base Project:** Built on [Playbook](https://github.com/GunroarCannon/playbook) by [@therealgunroar](https://github.com/GunroarCannon) (Walrus Session 8 winner), rebranded and extended from 1 Dec onwards with live Solana onchain inspection, CoinGecko API market & FX feeds, plain-English token search, wallet connect, Solana Actions (Blinks), custom editorial artwork, and an interactive `2:45` Demo Director.
**Data Attribution:** Powered by [CoinGecko API](https://www.coingecko.com/en/api).

WhatIf.sol turns complex financial and onchain checks into a plain-English, hand-drawn workbench. Search any token by name ("bonk", "jup") or mint address, connect your Phantom/Solflare wallet, or ask a what-if question in everyday words; WhatIf.sol pulls live CoinGecko and Solana RPC figures, snaps the dials, runs a deterministic sandboxed simulation, and gives a clear answer without jargon or ten-tab dashboards.

## What was built from 1 Dec onwards (CoinGecko Long Tail Hackathon)

Because this repository builds on an existing project, the entire Solana Consumer feature set below was built as a separate layered addition from 1 Dec onwards:

1. **Four Consumer Solana Workbenches (`public/sims/solana_*.html`, `src/lib/sims.ts`):**
   - **Pre-Swap Safety Check (`solana_preswap`):** Tests swap slippage against real pool depth, top-10 holder concentration, 24h sell pressure, pool age, and SPL mint/freeze authorities before you swap.
   - **LP vs. Just Holding (`solana_lp`):** Compares 50/50 Raydium/Orca fee yield against impermanent loss using live pool TVL, 24h volume, and 30-day OHLCV volatility.
   - **Wallet Crash & Digest (`solana_wallet`):** Connects a Solana wallet (Phantom / Solflare) or pasted address to inspect stablecoin, SOL, and long-tail exposure under market shocks.
   - **Pay Any Token & RWAs (`solana_rwa`):** Checks fiat-denominated merchant checkout (`EUR`, `GBP`, `CAD`, `AUD`, `MYR`, `NGN`, `PHP`) using live CoinGecko USDC FX rates (`liveFxUsdPerUnit`) settled in USDC, and compares tokenized stocks/RWAs against crypto drawdowns.
2. **CoinGecko + Solana RPC Backend Architecture (`src/models/entities/`, `src/schemas/`, `src/crud/`, `src/services/`, `src/routers/`, `src/core/`, `src/middleware/`):**
   - Strict five-layer architecture with circuit breakers, timeouts, bounded retries with jitter, bulkheads, structured log redaction, correlation IDs, and rate limiting.
   - `GET /api/solana/token-search` (search Solana tokens/pools by plain-English name, ticker, or contract address)
   - `GET /api/solana/token-check`, `GET /api/solana/pool-check`, `GET /api/solana/wallet-digest`, `GET /api/solana/rwa-markets`, `GET /api/solana/fiat-rates`
3. **Solana Actions / Blinks, Wallet Integration & Plain-English UX (`src/app/api/actions/token-check/route.ts`, `src/app/actions.json/route.ts`, `src/components/SolanaLiveBar.tsx`):**
   - Shareable Blink URLs returning live pre-swap safety verdicts and building valid unsigned Solana SPL Memo safety-attestation transactions.
   - Browser wallet connect (Phantom / Solflare), ticker search bar, live FX toggle, plus one-click sample tokens (`SOL`, `JUP`, `BONK`, `PYUSD`).
4. **Built-in 2:45 Demo Director & Custom Editorial Artwork (`src/components/DemoDirector.tsx`, `DEMO_SCRIPT.md`, `public/brand/whatif-logo.jpg`, `public/demo/*.jpg`):**
   - Click **"Watch 2:45 Demo"** on the landing page or app header to watch an automated, animated 9-beat walkthrough (gliding cursor, spotlight callout box, real workbench math, simulated AI chat callouts, and `H` Clean Record mode) synced to [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md).

## How CoinGecko API is used

- **Endpoints (`src/crud/coingecko_market_crud.ts`):**
  - `GET /onchain/search/pools?query={q}&network=solana&include=base_token,quote_token,dex` for plain-English token name and ticker discovery.
  - `GET /onchain/networks/solana/tokens/{address}?include=top_pools&include_composition=true` for price, FDV, liquidity reserves, and top pool composition.
  - `GET /onchain/networks/solana/tokens/{address}/info` for GT Score and Solana holder distribution (`top_10`).
  - `GET /onchain/networks/solana/tokens/{address}/top_holders` (Pro/Analyst tier) for top holder concentration.
  - `GET /onchain/networks/solana/tokens/{address}/pools` and `GET /onchain/networks/solana/pools/{pool_address}/ohlcv/day` for 24h buy/sell pressure, volume, TVL, and 30-day historical closes.
  - `GET /onchain/wallets/{address}/balances` and `GET /onchain/wallets/{address}/pnl` (Pro/Analyst tier), plus `GET /simple/price` (including live USDC fiat FX conversion across `EUR`, `GBP`, `CAD`, `AUD`, `MYR`, `NGN`, `PHP`) and `GET /simple/token_price/solana`.
  - `GET /rwas/markets` for tokenized stock, ETF, and commodity comparison feeds.
- **Tier & Graceful Fallback:** Configured for CoinGecko Pro/Analyst (`https://pro-api.coingecko.com/api/v3` with `x-cg-pro-api-key`) via `COINGECKO_API_KEY`, supporting Demo (`x-cg-demo-api-key`) via `COINGECKO_API_TIER=demo`, and falling back cleanly to public GeckoTerminal (`https://api.geckoterminal.com/api/v2`) and keyless CoinGecko `/simple/price` when no key is set.
- **Attribution:** `Powered by CoinGecko API` is displayed on the live Solana workbench bar, Demo Director, landing page, and About settings with a link to CoinGecko API.

## How Solana is used

- **Solana JSON-RPC (`src/crud/solana_rpc_crud.ts`):** Direct calls to `getAccountInfo` (`jsonParsed`) for SPL mint authority and freeze authority verification, `getTokenLargestAccounts` for onchain top-10 holder concentration, `getBalance` + `getParsedTokenAccountsByOwner` (SPL Token + Token-2022) for wallet holdings, and `getLatestBlockhash` for transaction construction.
- **Wallet Connect (`src/components/SolanaLiveBar.tsx`):** Connects Phantom or Solflare browser wallets to auto-load holdings into the Wallet Crash & Digest bench.
- **Solana Actions / Blinks (`src/app/actions.json/route.ts`, `src/app/api/actions/token-check/route.ts`):** Exposes discovery rules and `GET`/`POST` Action endpoints that construct unsigned Solana SPL Memo safety-attestation transactions (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`).

---

## Original Playbook: a what-if workbench that remembers you

**Live:** https://playbook-nu-six.vercel.app (pick any username + passcode; no email)

Playbook is a chatbot that runs simulations with you. You describe a real problem (a popsicle-stick bridge for a school contest, a checkout line that melts down at lunch, a solar setup that dies at 2 a.m.), and Playbook sets the dials on a hand-drawn workbench, runs the test, and explains what happened.

It uses **[Walrus Memory](https://github.com/MystenLabs/MemWal)** to remember each person across sessions and devices:

- **Constraints:** "Amara's bridge must use at most 50 sticks, wood glue only"
- **Best runs:** "Warren truss, 40cm span held 6.2kg using 23 sticks", with the exact dial settings
- **Failures:** "Flat beam snapped at 2.1kg. Cause: bending at mid-span"

When you open a new sheet, Playbook recalls these, **sets the dials to your best known configuration**, and won't suggest a design that already failed for you. A **memory kill switch** in the top bar turns all of this off, so you can compare the bot with and without memory.

Built for *Walrus Session 8: Chatbots That Remember*. LLM: **Qwen 3.8 27B on Groq** (open weights), and it can be switched to any OpenRouter or OpenAI-compatible model (including Ollama).

![Playbook screenshot](docs/screenshot.png)

---

## How the memory works

| When | What happens | Code |
|---|---|---|
| New sheet (memory ON) | 5 focused `recall()` queries (constraints, best runs, failures, profile, recent) → dedupe → the best-scoring `[WIN]` memory's `params=` restores the dials → the model writes a welcome-back | `src/lib/memory.ts` `bootstrapMemories`, `src/app/api/bootstrap/route.ts` |
| Every chat turn | 2 `recall()` queries (your message + bench constraints) are injected into the system prompt as *data, not instructions*. The UI shows "recalled N memories" | `src/app/api/chat/route.ts` |
| You state a fact | The model calls the `remember` tool: one third-person sentence, tagged `[CONSTRAINT]`, `[GOAL]`, `[PREF]`, `[PROFILE]` or `[INSIGHT]` | `src/app/api/chat/route.ts` |
| A bench test finishes | Failures are saved as `[FAILURE]` (unless they repeat a recent one). Passes are saved as `[WIN]` only if they beat your best. Both include the dial settings | `src/app/api/memories/route.ts` |
| Memory OFF | No recall, no remember tools, default dials, generic greeting | everywhere `memoryOn` is checked |

Every memory is a single line of text, because that is what Walrus Memory embeds and searches:

```
[WIN · truss] Warren truss, 40cm span held 6.2kg using 23 sticks. score=6.2 params={"design":"warren","spanCm":40,...}
```

The tag and the `score=`/`params=` suffix let the app restore dials from recalled memory alone. There's no local cache of "best settings". Walrus Memory is the source of truth.

**Users and namespaces:** a username and passcode gives you the namespace `pb-<username>` on the app's shared Walrus Memory account. You can also **bring your own Walrus Memory account** (account ID + delegate key from [memory.walrus.xyz](https://memory.walrus.xyz)) at sign-up or in settings. Your memories then go to *your* account. Keys are stored AES-256-GCM encrypted.

## The workbenches

| Bench | Model |
|---|---|
| Bridge Truss | Pin-jointed truss solved by the method of joints, Euler buckling for compression members, glue-joint limits, popsicle-stick counting |
| Checkout Rush | Multi-lane checkout simulated second by second (Poisson arrivals, walkouts, express lane) with seeded randomness, so every configuration faces the same customers |
| Off-Grid Solar | 10-minute energy balance over 1–3 days: battery, depth of discharge, panels, clouds, night load, load-shedding |
| Launch & Swing | Projectile with quadratic drag on Earth/Moon/Mars, and a non-linear pendulum (numerically integrated) |
| Outbreak | SIR epidemic in quarter-day steps: R0, vaccination, distancing from a chosen day, hospital beds vs demand, with a 200-person crowd that changes colour |
| Stopping Distance | Reaction distance + braking distance (v²/2a) with road surface, worn tyres, ABS, slope and phone distraction; a child runs out and you see the impact speed |
| Savings Goal | Month-by-month saving with compound interest, yearly raises, inflation (goal in today's money) and an emergency withdrawal |
| Bottle Rocket | Water rocket: thrust 2A(P−Patm), adiabatic air expansion, quadratic drag, fins vs tumbling, apogee vs target |
| Shelf Sag | A plank as a beam: deflection and bending stress for bracket or floating shelves, even or point loads, six board materials, long-term creep |
| Pulley, Lever & Ramp | Simple machines: block and tackle with pulley friction, levers, ramps with rolling or sliding friction, against your own strength |
| Egg Drop | Fall with quadratic drag and a parachute, then crush distance through padding and ground: peak g on the egg |
| Road Trip Fuel | Fuel use vs speed (drag grows with v²), load, AC and roof racks, with filling stations along the way |
| Rainwater Tank | Daily roof run-off vs household use through a typical year for Lagos, Abuja, Kano or Nairobi rainfall |
| Generator Fuel | One night's outage: kVA rating and overload, part-load fuel burn, tank life and the weekly fuel bill |
| Room Cooling | Heat balance of one room through a hot day (roof type, windows, people, appliances) against an AC's capacity |
| Electricity Bill | A month on a prepaid meter: each appliance's kWh capped by hours of supply, tariff and VAT, against a budget |
| Loan Repayment | Flat-rate vs reducing-balance repayments, fees, and the true yearly rate (IRR) against what you can afford |
| Break-even | A small shop or stall month by month: margin, fixed costs, growing sales and when the setup cost is paid back |
| Evacuation | Everyone out of a hall: reaction time, walking to the nearest exit and queues at doors limited by flow per metre |

Benches sit on five shelves in the picker (build, motion, home, money, people) with a search box. Every bench has 6–8 ready-made **scenarios** above its dials ("Saturday rush", "Texting at 80", "Microfinance, flat rate"…): one click sets every dial, and the bot knows their names. Some pass and some are meant to fail, so there's always something to fix.

Each sim is a standalone HTML file in `public/sims/`, running in a sandboxed iframe (`sandbox="allow-scripts"`). It talks to the app over `postMessage` (`src/lib/protocol.ts`), so a generated sim can follow the same contract.

## AI-built benches

If none of the benches fit, describe your idea ("a rainwater tank for my house: roof size, rainfall, daily use") in the bench picker, or just tell the chat. The model calls `build_bench` and a new simulation appears with its own dials, in about 10–40 seconds.

How it stays reliable with a 27B open model (`src/lib/sim-gen.ts`, `src/lib/sim-check.ts`):

1. **One contract, one worked example.** The model writes a JSON spec (dials, brief, pass rule) and a small canvas script against the same protocol and drawing kit as the hand-built sims.
2. **Strict parsing.** Dials are clamped into valid ranges and the code is compiled (`vm.Script`) to catch syntax errors with the exact line.
3. **Headless smoke run.** The script runs in a Node `vm` with a fake canvas and clock and a 1.5 s CPU limit. It must start, publish metrics and finish a test, so crashes and infinite loops never reach a browser. The vm gets no host objects (null-prototype global, string code generation disabled), so the script can't reach `process`.
4. **Physics review.** A second short model call hand-checks the sim's own result for its default settings. It caught a shelf bench reporting 23 mm of sag where the beam formula gives about 2.3 mm (a unit bug), so that bench gets rewritten.
5. **Repair loop.** If a bench still crashes in the browser (`SIM_ERROR`, or no result within 25 s), the error goes back to the model, which fixes its own code, at most twice. In the chat, `revise_bench` changes a bench on request.

### Sprites: icons as game assets

Benches draw real objects instead of boxes. The drawing kit (`public/sims/bench.js`) has three sprite helpers:

- `D.icon(name, x, y, size, {color, flip, rotate, label})` draws one of ~930 icons from `public/sims/icons.js`: a "physical world" subset of [Font Awesome Free](https://fontawesome.com) (people, animals, vehicles, buildings, food, energy, weather, tools, money, medical…) plus hand-drawn extras Font Awesome doesn't have (elephant, walrus, popsicle stick, and sim doodles in `scripts/doodle-sprites.mjs`: pulley, water tank, generator, parachute, keke, market stall, jerrycan, hand pump, AC unit, prepaid meter, hen, goat and more). The pack loads lazily the first time a sim draws an icon.
- `D.person(x, y, h, {pose})` draws a stick figure: stand, walk, run, wave, sit, carry, lie, fall.
- `D.token(label, x, y, size)` draws a labelled circle for anything with no icon. An unknown icon name falls back to a token, so a typo never crashes a sim.

The AI never sees all 930 names. `src/lib/icons.ts` searches an icon map (names, labels, Font Awesome's search terms and our aliases such as `coffee → mug-hot`, `lift → elevator`) for the words in the request and puts the ~20 best matches in the prompt. The full map is in [docs/ICONS.md](docs/ICONS.md). Regenerate everything with `node scripts/build-icons.mjs`.

On a phone, every sim is laid out at 500 px wide and scaled down, so labels shrink instead of colliding.

Generated code only ever runs in the sandboxed iframe (opaque origin, no cookies) behind a CSP that blocks network access. Each bench belongs to one person. Building one is saved to Walrus Memory as a `[SIM]` memory, so the bot remembers what you built.

## Landing page and email list

Signed-out visitors get a landing page (`src/components/Landing.tsx`, also at `/welcome`) explaining the app, Walrus Memory and the use cases. A dotted arrow follows your scroll through the sections and the diagrams drop into place as they come into view. The email sign-up (landing page and the About tab in settings) stores addresses in the `subscribers` table via `POST /api/subscribe`. Click the Playbook logo in the app for About, account and theme settings.

## Run it locally

Requirements: Node 20.9+ and pnpm.

```bash
git clone https://github.com/Ksschkw/playbook.git whatif-sol && cd whatif-sol
pnpm install
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Where to get it |
|---|---|
| `COINGECKO_API_KEY` | optional for public fallback; insert your CoinGecko Pro/Analyst or Demo API key (`COINGECKO_API_TIER=pro` or `demo`) |
| `SOLANA_RPC_URL` | Solana JSON-RPC endpoint (defaults to `https://api.mainnet-beta.solana.com`) |
| `GROQ_API_KEY` | [console.groq.com](https://console.groq.com/keys). The free tier works for trying it alone, but one key is shared by everyone using the app (about 8k tokens and 1k output tokens per minute). Use the Dev tier for real users |
| `MEMWAL_ACCOUNT_ID`, `MEMWAL_PRIVATE_KEY` | [memory.walrus.xyz](https://memory.walrus.xyz): create an account and a delegate key |
| `MEMWAL_SERVER_URL` | `https://relayer.memory.walrus.xyz` (mainnet) or `https://relayer-staging.memory.walrus.xyz` (testnet) |
| `AUTH_SECRET` | any long random string: `openssl rand -hex 32` |
| `DATABASE_URL` | optional locally. Leave it empty to use a JSON file in `.data/`. Use Neon Postgres in production |

```bash
pnpm dev   # http://localhost:3000
pnpm test  # architecture check, code hygiene, secret scan, and unit/router tests
```

Without MemWal keys, the app falls back to the SDK's in-memory `MemWalMock`, labelled "local mock" in the sidebar, so you can try the UI first.

### Switching the model

```bash
LLM_PROVIDER=groq               LLM_MODEL=qwen/qwen3.8-27b
LLM_PROVIDER=openrouter         LLM_MODEL=qwen/qwen-2.5-72b-instruct   OPENROUTER_API_KEY=...
LLM_PROVIDER=openai-compatible  LLM_MODEL=qwen2.5:14b  OPENAI_COMPATIBLE_BASE_URL=http://localhost:11434/v1   # Ollama
```

## Deploy (Vercel + Neon)

See [`DEPLOY_VERCEL.md`](DEPLOY_VERCEL.md) for the complete environment-variable reference, free-tier API key setup (`AUTH_SECRET`, `GROQ_API_KEY`, Neon `DATABASE_URL`, `COINGECKO_API_KEY`, `SOLANA_RPC_URL`, `MEMWAL_*`), and post-deploy verification URLs.

1. Push to GitHub (`Ksschkw/playbook`) and import the repo in Vercel.
2. Add a Neon Postgres database from the Vercel Marketplace (it sets `DATABASE_URL`). Tables are created automatically on first request.
3. Add `AUTH_SECRET`, `GROQ_API_KEY`, `LLM_PROVIDER`, `LLM_MODEL`, and optional `COINGECKO_API_KEY` / `SOLANA_RPC_URL` / `MEMWAL_*` environment variables.
4. Deploy.

## Demo Script

See [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md) for the exact 2:45 voiceover script synced to the built-in **Watch 2:45 Demo** button.

## Project layout

```
src/lib/memory.ts        Walrus Memory: client per user, tagged memory format, recall/remember, bootstrap
src/lib/sims.ts          Bench registry (dial specs shared by the UI and the model's tools)
src/lib/prompts.ts       System prompt (memory ON vs OFF)
src/lib/llm.ts           Provider switch (Groq / OpenRouter / OpenAI-compatible)
src/lib/sim-gen.ts       AI-built benches: prompt contract, parsing, physics review, retry loop
src/lib/sim-check.ts     Headless smoke run of generated sims in an isolated vm
src/lib/sim-doc.ts       Wraps generated code in a CSP-locked document for the sandboxed iframe
src/lib/icons.ts         Icon map search: which sprites fit a bench request
scripts/build-icons.mjs  Builds the sprite pack, icon map and UI icons from Font Awesome Free
src/app/api/chat         Streaming chat: recall → model + tools (set_dials, remember, recall, switch_bench, build_bench, revise_bench)
src/app/api/sims         Build / fetch / repair AI-built benches
src/app/api/bootstrap    New sheet: recall, restore dials, welcome-back
src/app/api/memories     Bench results → memory; memory ledger
public/sims/*.html       Hand-built simulations + bench.js drawing kit + icons.js sprite pack
src/components/Landing.tsx  Public landing page
docs/FRICTION_LOG.md     Bugs and friction found while integrating Walrus Memory with an open model
```

## License

MIT. Icons: [Font Awesome Free](https://fontawesome.com) by Fonticons, Inc., licensed [CC BY 4.0](https://fontawesome.com/license/free) (the elephant, popsicle stick and walrus sprites are our own).
