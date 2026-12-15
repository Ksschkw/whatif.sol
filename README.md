# WhatIf.sol

> **Is that token safe to swap? Check first, in plain words.**

WhatIf.sol is four small Solana checks for everyday users. Each one turns live CoinGecko and Solana data into a picture you can play with and a green, amber or red answer, before you spend anything.

- **Live app:** [whatifsol.vercel.app/?sandbox=1](https://whatifsol.vercel.app/?sandbox=1) (no sign-up)
- **2:30 tour:** [whatifsol.vercel.app/?demo=1](https://whatifsol.vercel.app/?demo=1)
- **Track:** CoinGecko Long Tail Hackathon, Consumer Apps
- **Data:** provided by [CoinGecko API](https://www.coingecko.com/en/api) and Solana mainnet RPC

| Workbench | LP vs holding (mobile) |
| :---: | :---: |
| ![Workbench](docs/screenshots/whatif-workbench.png) | ![LP check on mobile](docs/screenshots/whatif-lp-mobile.png) |

## The four checks

| Check | The question it answers | Live data |
| :--- | :--- | :--- |
| **Pre-swap check** (opens first) | "If I buy this, can I sell it again, and what will the trade cost me?" | Pool depth, top holders, 24h sells (CoinGecko on-chain); mint and freeze settings (Solana RPC) |
| **LP vs just holding** | "Do pool fees beat simply holding if the price moves?" | Pool fees, volume, 30-day price history (CoinGecko on-chain) |
| **Wallet crash test** | "If the market drops, do I stay above the floor I need?" | Wallet balances and prices (CoinGecko on-chain, Solana RPC) |
| **Pay any token** | "What does this EUR or NGN invoice cost in USDC, and how do tokenized stocks compare?" | FX and tokenized-stock prices (CoinGecko) |

Every number on screen is labelled **LIVE** or **SAMPLE**, with a "Data from" line naming the source and when it was fetched. Each bench opens with a one-line question and an everyday comparison (a crowded exit door, a vending machine with a lock), so a newcomer can follow it without crypto words. The reasoning behind that is in [docs/DESIGN_PHILOSOPHY.md](docs/DESIGN_PHILOSOPHY.md).

**My checks.** Sign in and tell the chat a rule once ("never more than 2% slippage", "keep $500 in stables"). It is saved with your account in the app's database and applied to every later check.

**Share a check.** The pre-swap check is also a Solana Action (Blink) at `/api/actions/token-check`, returning the verdict and an unsigned SPL Memo "I checked this" receipt for the wallet to sign.

## How CoinGecko is used

All calls run server-side in `src/crud/coingecko_market_crud.ts`.

| Feature | Endpoint |
| :--- | :--- |
| Search by name or ticker | `/onchain/search/pools?network=solana` |
| Pool depth and composition | `/onchain/networks/solana/tokens/{address}?include=top_pools` |
| Holder concentration | `/onchain/networks/solana/tokens/{address}/top_holders` and `/info` |
| Fees and volatility | `/onchain/networks/solana/pools/{pool}/ohlcv/day` |
| Wallet value | `/onchain/wallets/{address}/balances`, `/simple/token_price/solana` |
| Checkout FX | `/simple/price` |
| Tokenized stocks | `/rwas/markets` (falls back to `/coins/markets?category=tokenized-stock`) |

**Key setup.** A free CoinGecko Demo key is enough: create one on the [Demo plan](https://www.coingecko.com/en/api/pricing), then set `COINGECKO_API_KEY` and `COINGECKO_API_TIER=demo` (in `.env.local`, or in Vercel's environment variables). A paid or Analyst key uses `COINGECKO_API_TIER=pro` and also unlocks top-holder data. With no key the app still runs on the keyless GeckoTerminal feed, and the data line under each check says so.

## Run it

Node 20.9+ and pnpm. No database needed locally (a JSON file in `.data/` is used). In production set `DATABASE_URL` to a Postgres URL (Neon works): accounts, chats, My checks, built benches and Blink receipts are stored there, and the tables are created on first use. Without it, Vercel can only write to `/tmp`, which is wiped on every restart.

```bash
git clone https://github.com/Ksschkw/whatif.sol.git
cd whatif.sol
pnpm install
cp .env.example .env.local   # add COINGECKO_API_KEY, AUTH_SECRET, optional GROQ_API_KEY
pnpm dev                     # http://localhost:3000/?sandbox=1
pnpm test                    # architecture checks + 37 tests
pnpm build
```

## Layout

```text
src/crud/        CoinGecko and Solana RPC clients (timeouts, retries, circuit breakers)
src/services/    Token safety, pool simulation, wallet digest, Blink services
src/app/api/     Solana data routes, Blink action, chat and agent
src/components/  Workbench, live data bar, chat, tour
public/sims/     The four canvas benches (solana_kit.js holds the shared newcomer layout)
```

## License

MIT. Icons by [Font Awesome Free](https://fontawesome.com) (CC BY 4.0). Built on [Playbook](https://github.com/GunroarCannon/playbook) and extended for Solana from 1 Dec.
