/**
 * Example workspace for guests: sample threads, transcripts and saved checks.
 * Every number here is a made-up example, and the UI labels it that way.
 */

import type { UIMessage } from "ai";

export interface DemoThreadRow {
  readonly id: string;
  readonly title: string;
  readonly sim_id: string;
  readonly memory_on: boolean;
  readonly updated_at: string;
}

export interface DemoMemoryRow {
  readonly id: string;
  readonly kind: string;
  readonly sim_id: string | null;
  readonly text: string;
  readonly status: "pending" | "done" | "failed";
  readonly created_at: string;
}

export const DEMO_MEMORIES: readonly DemoMemoryRow[] = [
  {
    id: "dm-1",
    kind: "CONSTRAINT",
    sim_id: "solana_preswap",
    text: "[CONSTRAINT] Example: Reject any Solana token pool below $50,000 liquidity or active Freeze Authority.",
    status: "done",
    created_at: "2026-12-14T18:10:00Z",
  },
  {
    id: "dm-2",
    kind: "WIN",
    sim_id: "solana_lp",
    text: "[WIN] Example: Raydium SOL/USDC 0.25% pool generated +$150 fees vs -$23 IL (+$127 net ahead) at -35% SOL.",
    status: "done",
    created_at: "2026-12-14T19:22:00Z",
  },
  {
    id: "dm-3",
    kind: "CONSTRAINT",
    sim_id: "solana_wallet",
    text: "[CONSTRAINT] Example: Maintain emergency wallet floor >= $1,800 USD under a -35% SOL crash.",
    status: "done",
    created_at: "2026-12-14T20:05:00Z",
  },
  {
    id: "dm-4",
    kind: "INSIGHT",
    sim_id: "solana_rwa",
    text: "[INSIGHT] Example: EUR 120 checkout settles ~$128.88 USDC cleanly when pool depth exceeds $120k.",
    status: "done",
    created_at: "2026-12-14T21:40:00Z",
  },
  {
    id: "dm-5",
    kind: "FAILURE",
    sim_id: "solana_preswap",
    text: "[FAILURE] Example: Blocked $500 swap into thin $6k meme pool (14.2% slippage and Freeze Authority active).",
    status: "done",
    created_at: "2026-12-15T00:15:00Z",
  },
];

export const DEMO_THREADS: readonly DemoThreadRow[] = [
  {
    id: "demo-preswap-jup",
    title: "Example: Pre-Swap: $JUP Safety Check",
    sim_id: "solana_preswap",
    memory_on: true,
    updated_at: "2026-12-15T02:10:00Z",
  },
  {
    id: "demo-lp-sol-usdc",
    title: "Example: SOL/USDC LP (-35% Stress)",
    sim_id: "solana_lp",
    memory_on: true,
    updated_at: "2026-12-15T01:45:00Z",
  },
  {
    id: "demo-rwa-eur-checkout",
    title: "Example: EUR 120 Checkout & RWA Hedge",
    sim_id: "solana_rwa",
    memory_on: true,
    updated_at: "2026-12-15T01:10:00Z",
  },
  {
    id: "demo-wallet-drill",
    title: "Example: Phantom Crash Drill (-35% SOL)",
    sim_id: "solana_wallet",
    memory_on: true,
    updated_at: "2026-12-15T00:30:00Z",
  },
];

export const DEMO_MESSAGES_BY_THREAD: Readonly<Record<string, UIMessage[]>> = {
  "demo-preswap-jup": [
    {
      id: "m-jup-boot",
      role: "assistant",
      parts: [
        {
          type: "data-bootstrap",
          data: {
            memoryOn: true,
            ms: 140,
            preset: { sentence: "Min $50k liquidity & revoked authorities", params: { tradeUsd: 250, liquidityUsd: 450000, top10Pct: 22, sellPressurePct: 48, poolAgeDays: 180, mintRevoked: true, freezeRevoked: true } },
            memories: [
              { kind: "CONSTRAINT", simId: "solana_preswap", sentence: "Reject pools below $50k depth or with active Freeze Authority." },
              { kind: "FAILURE", simId: "solana_preswap", sentence: "Blocked $500 swap into $6k meme pool (14.2% slippage)." },
            ],
          },
        } as never,
        {
          type: "text",
          text: "This is an example conversation with made-up sample numbers, so you can see how a check reads. Type any token, like BONK, to get real live numbers.",
        },
      ],
    },
    {
      id: "m-jup-u1",
      role: "user",
      parts: [{ type: "text", text: "Check if $JUP is safe for a $250 swap before I connect Phantom." }],
    },
    {
      id: "m-jup-a1",
      role: "assistant",
      parts: [
        {
          type: "data-agent",
          data: {
            steps: [
              {
                stepId: "st-1",
                tool: "inspect_solana_token",
                title: "Sample numbers · CoinGecko Pool + Solana RPC · $JUP",
                detail: "JUP/USDC Orca pool depth $450,000 · Mint Revoked · Freeze Revoked · Top 10 holders 22%",
                status: "done",
              },
              {
                stepId: "st-2",
                tool: "set_dials",
                title: "Sample numbers · Deterministic Slippage Verified",
                detail: "$250 trade impact: ~0.11% slippage. Meets every saved safety limit.",
                status: "done",
              },
            ],
          },
        } as never,
        {
          type: "text",
          text: "Clear to swap: Jupiter ($JUP) clears $450,000 pool liquidity (~0.11% slippage on $250) with both Mint and Freeze Authorities revoked. You can inspect any other Solana ticker or paste a mint address above.",
        },
      ],
    },
  ],
  "demo-lp-sol-usdc": [
    {
      id: "m-lp-u1",
      role: "user",
      parts: [{ type: "text", text: "If SOL drops 35% over 30 days, does SOL/USDC LPing still beat just holding?" }],
    },
    {
      id: "m-lp-a1",
      role: "assistant",
      parts: [
        {
          type: "data-agent",
          data: {
            steps: [
              {
                stepId: "lp-1",
                tool: "fetch_pool_ohlcv",
                title: "Sample numbers · CoinGecko 30d OHLCV · SOL/USDC",
                detail: "Pool TVL $500,000 · 24h Volume $800,000 · Fee Tier 0.25%",
                status: "done",
              },
              {
                stepId: "lp-2",
                tool: "set_dials",
                title: "Sample numbers · Simulated -35% Stress Over 30 Days",
                detail: "Fee revenue +$150 vs -2.26% (-$23) Impermanent Loss -> +$127 net ahead of holding.",
                status: "done",
              },
            ],
          },
        } as never,
        {
          type: "text",
          text: "Yes: at $800k daily volume and 0.25% fee tier, projected trading fees (+$150 on $1,000) outweigh the -$23 impermanent loss from a -35% SOL drop, leaving your LP +$127 ahead.",
        },
      ],
    },
  ],
  "demo-rwa-eur-checkout": [
    {
      id: "m-rwa-u1",
      role: "user",
      parts: [{ type: "text", text: "Quote a EUR 120 merchant checkout in USDC and check 50% tokenized T-Bill hedging." }],
    },
    {
      id: "m-rwa-a1",
      role: "assistant",
      parts: [
        {
          type: "data-agent",
          data: {
            steps: [
              {
                stepId: "rwa-1",
                tool: "quote_fiat_or_rwa",
                title: "Sample numbers · CoinGecko /simple/price & /rwas/markets",
                detail: "1 EUR = $1.074 USD -> EUR 120.00 settles ~$128.88 USDC (<1.5% slippage).",
                status: "done",
              },
            ],
          },
        } as never,
        {
          type: "text",
          text: "EUR 120.00 settles at ~$128.88 USDC on any token with >=$120k pool depth. Switch the workbench selector to RWA hedge test to stress-test 50% tokenized treasuries during a -40% crash.",
        },
      ],
    },
  ],
  "demo-wallet-drill": [
    {
      id: "m-wal-u1",
      role: "user",
      parts: [{ type: "text", text: "Does a $2,500 wallet (30% USDC, 45% SOL, 25% long-tail) hold above $1,800 if SOL crashes 35%?" }],
    },
    {
      id: "m-wal-a1",
      role: "assistant",
      parts: [
        {
          type: "data-agent",
          data: {
            steps: [
              {
                stepId: "wal-1",
                tool: "inspect_wallet_exposure",
                title: "Sample numbers · Wallet Shock Simulation (-35% SOL)",
                detail: "Ending value ~$1,788–$1,806 depending on long-tail downside beta vs your $1,800 floor.",
                status: "done",
              },
            ],
          },
        } as never,
        {
          type: "text",
          text: "Your 30% USDC reserve stabilizes nearly the entire -35% SOL drawdown. Adjust the Stablecoins fader slightly up to 35% or paste your Phantom wallet address above to pull live RPC balances.",
        },
      ],
    },
  ],
};
