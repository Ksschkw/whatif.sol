# WhatIf.sol -- 2:45 Demo Director Voiceover Script

Built to sync second-for-second with the in-app **Watch 2:45 Demo** button inside `WhatIf.sol`.

## Quick Recording Setup

1. Open the app (deployed Vercel URL or `http://localhost:3000`).
2. Click **"Try Without Signing In"** (or click **"Watch 2:45 Demo"** right on the landing page, which auto-enters cleanly too).
3. Click **"Watch 2:45 Demo"** in the top-right header (`0:00 / 2:45` bar appears at the bottom).
4. Press **`H`** (or click **Clean Record**) to hide the bottom teleprompter strip if you want a pure screen recording, or keep it visible on a second monitor / bottom crop so you can read the beat cues live.
5. Start your screen recorder (OBS / Loom / QuickTime) and hit **Play**. Talk at a relaxed, natural pace (~130 words/min). Stop recording when Beat 6 hits **`2:45`**.

---

## Beat-by-Beat Script (`0:00` to `2:45`)

### Beat 1 -- The Problem (`0:00 - 0:22`, 22s)
*On screen: Detective illustration + Problem card.*

> "If you are new to Solana and someone sends you a token link in a group chat, how do you know it is safe before you buy? Usually you get stuck opening five tabs: a DEX screener, a block explorer, an authority checker, and a spreadsheet -- and by the time you decode what mint authority or liquidity depth even means, you either miss the trade or walk straight into a rug pull."

---

### Beat 2 -- Meet WhatIf.sol (`0:22 - 0:42`, 20s)
*On screen: Gecko guide + spotlight on the Solana Live Bar ("Powered by CoinGecko API") + workbench preview.*

> "Meet WhatIf.sol -- a zero-jargon Solana simulator for everyday users, powered by the CoinGecko API and Solana RPC. Instead of drowning you in ten-tab dashboards or letting an AI hallucinate numbers, every check runs on deterministic browser math fed directly by live CoinGecko pools, prices, and onchain Solana state."

---

### Beat 3A -- Pre-Swap Safety Check: Safe Token (`0:42 - 1:02`, 20s)
*On screen: Spotlight highlights JUP sample button; workbench switches to `solana_preswap`; dials snap to $250, $450k depth; simulated chat callout appears; workbench stamps **SAFE TO SWAP**.*

> "Let us try a real check. You can search any Solana token by plain English name -- like 'bonk' or 'jup' -- or paste a mint address. Here we load Jupiter for a 250-dollar swap. In one glance, WhatIf.sol verifies 450k pool depth on CoinGecko, checks Solana RPC to confirm both mint and freeze authorities are revoked, and stamps it Safe to Swap."

---

### Beat 3B -- Catching a Rug Before You Ape (`1:02 - 1:17`, 15s)
*On screen: Dials snap to $500 trade, $6k liquidity, 68% top-10 concentration, active freeze authority; workbench hits Run Test and stamps **HIGH RUG RISK**.*

> "Now compare a thin memecoin: six thousand dollars in liquidity, 68 percent held by the top ten wallets, and an active freeze authority. Hit Test -- WhatIf.sol flags High Rug Risk score 100 out of 100 and warns you that the creator can freeze your sells before you spend a cent."

---

### Beat 3C -- Shareable Solana Action Blink (`1:17 - 1:28`, 11s)
*On screen: Cursor glides to **Copy Blink URL** (`data-demo="copy-blink-btn"`).*

> "Want to protect a friend before they buy? One click copies a live Solana Action Blink URL so anyone can inspect the exact same safety card and sign an onchain safety receipt right from a Blink client."

---

### Beat 4A -- LP Reality Check (`1:28 - 1:49`, 21s)
*On screen: Workbench switches to `solana_lp` with `depositUsd=$1000`, `priceMovePct=-35%`, `days=30`; CoinGecko 30d OHLCV badge highlights; fee bars vs impermanent loss curve animate.*

> "What about earning yield as a liquidity provider? People ask all the time: if SOL drops 35 percent over 30 days, do trading fees actually beat just holding? Using CoinGecko pool TVL, 24-hour volume, and 30-day OHLCV volatility, the simulator races projected fees against impermanent loss day by day."

---

### Beat 4B -- Pay Any Token & RWA Hedges (`1:49 - 2:08`, 19s)
*On screen: Workbench switches to `solana_rwa` checkout (`120 EUR -> USDC`) with live CoinGecko FX badge + tokenized stocks comparison.*

> "WhatIf.sol also powers everyday checkout and hedging. Merchants can quote in EUR, GBP, NGN, MYR, or PHP using live CoinGecko USDC exchange rates, check if your token has enough DEX liquidity to settle in USDC, or compare tokenized stocks from CoinGecko RWA markets to cushion SOL drawdowns."

---

### Beat 5 -- Wallet Digest & Walrus Memory (`2:08 - 2:29`, 21s)
*On screen: Wallet Guardian illustration + `solana_wallet` stress-test (`$2,500` portfolio, `-35% SOL` shock) + Walrus Memory toggle highlight.*

> "You can connect Phantom or Solflare to get a plain-English breakdown of your wallet across stablecoins, SOL, and long-tail tokens -- and stress-test a 35 percent crash against your comfort floor. Turning on Walrus Memory saves your personal safety rules -- like never buying pools under 50k -- across sessions."

---

### Beat 6 -- Close (`2:29 - 2:45`, 16s)
*On screen: Gecko guide closing badge (`WHATIF.SOL`).*

> "That is WhatIf.sol: plain-English answers, real CoinGecko long-tail data, deep Solana RPC and Blink verification, and deterministic what-if math anyone can trust before they click swap. Try it live from the link below -- thanks for watching."
