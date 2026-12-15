/**
 * Shared simulation registry. Used by the UI (to render dials) and by the server
 * (to describe sims to the model and validate the `set_dials` tool).
 *
 * Every sim — hand-built or AI-generated — speaks the same postMessage protocol (see src/lib/protocol.ts).
 */

import type { UiIconName } from "@/components/ui-icons";

export type ParamValue = number | string | boolean;

export type ParamSpec = {
  key: string;
  label: string;
  /** dial = rotary knob, fader = slider, toggle = knife switch, select = rotary selector */
  control: "dial" | "fader" | "toggle" | "select";
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { value: string; label: string }[];
  default: ParamValue;
  /** Only show this control when another param equals a value. */
  showIf?: { key: string; equals: ParamValue };
  hint?: string;
};

/** A ready-made scenario: one click sets these dials (everything else goes back to its default). */
export type SimPreset = {
  id: string;
  label: string;
  icon: UiIconName;
  /** One plain sentence: what this scenario is. Shown under the preset row when it's picked. */
  note: string;
  params: Record<string, ParamValue>;
};

export type SimCategory = "solana";

export const CATEGORIES: { id: SimCategory; label: string; icon: UiIconName }[] = [
  { id: "solana", label: "Solana & Long Tail", icon: "wallet" },
];

export type SimDef = {
  id: string;
  name: string;
  tagline: string;
  /** Where the sandboxed sim lives. Hand-built sims are static files in /public/sims. */
  src: string;
  /** What the model needs to know to reason about this sim. */
  brief: string;
  params: ParamSpec[];
  /** Words people use for this domain, used to route new chats to the right bench. */
  keywords: string[];
  /** Hand-built benches only: which shelf of the bench picker it sits on. */
  category?: SimCategory;
  /** Hand-built benches only: one-click scenarios shown above the dials. */
  presets?: SimPreset[];
  /** True for benches the AI wrote for one person (code lives in the database, not /public). */
  custom?: boolean;
};

export const SIMS: SimDef[] = [
  {
    id: "solana_preswap",
    name: "Pre-Swap Safety Check",
    tagline: "Check rug risk, liquidity, holder share, and slippage before swapping on Solana",
    src: "/sims/solana_preswap.html",
    category: "solana",
    keywords: ["solana", "swap", "token", "rug", "mint", "freeze", "slippage", "liquidity", "holder", "whale", "pump", "raydium", "jupiter", "coingecko"],
    brief:
      "Plain-English Solana pre-swap safety simulator driven by CoinGecko onchain pools, holder distribution, 24h sell pressure, " +
      "and direct Solana RPC mint/freeze authority checks. Estimates constant-product AMM slippage for tradeUsd against liquidityUsd, " +
      "scores rug risk (0-100), and PASSES only when freezeRevoked is true, liquidityUsd >= 10000, slippage < 5%, and top10Pct < 55%.",
    params: [
      { key: "tradeUsd", label: "Swap amount", control: "dial", min: 10, max: 50000, step: 10, unit: "$", default: 250 },
      { key: "liquidityUsd", label: "Pool liquidity", control: "fader", min: 1000, max: 2000000, step: 1000, unit: "$", default: 250000 },
      { key: "top10Pct", label: "Top 10 holders", control: "fader", min: 1, max: 100, step: 1, unit: "%", default: 22 },
      { key: "sellPressurePct", label: "24h sell share", control: "fader", min: 0, max: 100, step: 1, unit: "%", default: 48 },
      { key: "poolAgeDays", label: "Pool age", control: "dial", min: 0.1, max: 365, step: 0.5, unit: "days", default: 45 },
      { key: "mintRevoked", label: "Mint authority revoked", control: "toggle", default: true },
      { key: "freezeRevoked", label: "Freeze authority revoked", control: "toggle", default: true },
    ],
    presets: [
      { id: "bluechip", label: "Liquid token ($250)", icon: "circle-check", note: "Deep $250k pool, revoked authorities, healthy holder spread.", params: { tradeUsd: 250, liquidityUsd: 250000, top10Pct: 22, sellPressurePct: 48, poolAgeDays: 45, mintRevoked: true, freezeRevoked: true } },
      { id: "thin_meme", label: "Thin memecoin rug risk", icon: "triangle-exclamation", note: "New 3-hour pool with $6k liquidity, 68% whale concentration, and active freeze authority.", params: { tradeUsd: 500, liquidityUsd: 6000, top10Pct: 68, sellPressurePct: 74, poolAgeDays: 0.2, mintRevoked: false, freezeRevoked: false } },
      { id: "whale_swap", label: "Large $15k order", icon: "scale-balanced", note: "Even a decent $80k pool slips hard when your single swap is too big.", params: { tradeUsd: 15000, liquidityUsd: 80000, top10Pct: 30, sellPressurePct: 52, poolAgeDays: 20, mintRevoked: true, freezeRevoked: true } },
    ],
  },
  {
    id: "solana_lp",
    name: "LP vs. Just Holding",
    tagline: "Test whether Raydium/Orca trading fees beat impermanent loss",
    src: "/sims/solana_lp.html",
    category: "solana",
    keywords: ["lp", "liquidity", "pool", "impermanent", "loss", "fees", "apr", "raydium", "orca", "meteora", "hold", "yield"],
    brief:
      "Deterministic 50/50 DEX liquidity pool vs hold simulator populated from CoinGecko pool TVL, 24h volume, and 30d OHLCV volatility. " +
      "Compares earned fee share (dailyVolumeUsd * feeTierPct * depositUsd/poolTvlUsd * days) against 50/50 impermanent loss for priceMovePct. " +
      "PASSES when LP net value equals or exceeds simply holding the starting tokens.",
    params: [
      { key: "depositUsd", label: "Your LP deposit", control: "dial", min: 50, max: 100000, step: 50, unit: "$", default: 1000 },
      { key: "poolTvlUsd", label: "Pool TVL", control: "fader", min: 10000, max: 20000000, step: 10000, unit: "$", default: 500000 },
      { key: "dailyVolumeUsd", label: "24h pool volume", control: "fader", min: 1000, max: 50000000, step: 5000, unit: "$", default: 800000 },
      { key: "feeTierPct", label: "Pool fee tier", control: "dial", min: 0.05, max: 2, step: 0.05, unit: "%", default: 0.25 },
      { key: "priceMovePct", label: "SOL/token move", control: "fader", min: -80, max: 200, step: 5, unit: "%", default: -35 },
      { key: "days", label: "Horizon", control: "dial", min: 1, max: 365, step: 1, unit: "days", default: 30 },
    ],
    presets: [
      { id: "sol_drop", label: "SOL drops 35%", icon: "chart-line", note: "High-volume $500k pool tested against a 35% SOL drop over 30 days.", params: { depositUsd: 1000, poolTvlUsd: 500000, dailyVolumeUsd: 800000, feeTierPct: 0.25, priceMovePct: -35, days: 30 } },
      { id: "quiet_pool", label: "Quiet pool crash", icon: "triangle-exclamation", note: "Low daily volume ($40k) cannot offset a 55% price drop.", params: { depositUsd: 1000, poolTvlUsd: 500000, dailyVolumeUsd: 40000, feeTierPct: 0.25, priceMovePct: -55, days: 30 } },
      { id: "chop_fees", label: "Sideways fee farm", icon: "coins", note: "Little net price change (+5%) while high volume racks up fees.", params: { depositUsd: 2500, poolTvlUsd: 600000, dailyVolumeUsd: 1500000, feeTierPct: 0.25, priceMovePct: 5, days: 45 } },
    ],
  },
  {
    id: "solana_wallet",
    name: "Wallet Crash & Digest",
    tagline: "Stress-test your real Solana wallet holdings against market shocks",
    src: "/sims/solana_wallet.html",
    category: "solana",
    keywords: ["wallet", "digest", "pnl", "portfolio", "holdings", "phantom", "solflare", "crash", "drawdown", "stablecoin", "balance"],
    brief:
      "Plain-English Solana wallet digest and shock simulator. Splits a wallet into Stablecoins (1.0x), SOL (1.0x shock), and long-tail SPL tokens (1.5x downside beta). " +
      "Can auto-load real wallet balances via Solana RPC + CoinGecko spot prices/PnL. PASSES when ending wallet value stays at or above targetFloorUsd.",
    params: [
      { key: "portfolioUsd", label: "Wallet value", control: "dial", min: 50, max: 1000000, step: 50, unit: "$", default: 2500 },
      { key: "stablePct", label: "Stablecoins", control: "fader", min: 0, max: 100, step: 5, unit: "%", default: 30 },
      { key: "solPct", label: "SOL share", control: "fader", min: 0, max: 100, step: 5, unit: "%", default: 45 },
      { key: "altPct", label: "Long-tail tokens", control: "fader", min: 0, max: 100, step: 5, unit: "%", default: 25 },
      { key: "solShockPct", label: "SOL market move", control: "fader", min: -80, max: 150, step: 5, unit: "%", default: -35 },
      { key: "targetFloorUsd", label: "Safety floor", control: "dial", min: 50, max: 900000, step: 50, unit: "$", default: 1800 },
    ],
    presets: [
      { id: "balanced", label: "Balanced 30% stables", icon: "wallet", note: "30% USDC cushion absorbs a 35% SOL drop.", params: { portfolioUsd: 2500, stablePct: 30, solPct: 45, altPct: 25, solShockPct: -35, targetFloorUsd: 1800 } },
      { id: "all_memes", label: "80% memecoins", icon: "triangle-exclamation", note: "Heavy long-tail exposure gets hit 1.5x harder in a selloff.", params: { portfolioUsd: 2500, stablePct: 5, solPct: 15, altPct: 80, solShockPct: -40, targetFloorUsd: 1800 } },
      { id: "bull_rally", label: "SOL +60% rally", icon: "bolt", note: "See how much upside your current mix captures in a bull run.", params: { portfolioUsd: 2500, stablePct: 25, solPct: 50, altPct: 25, solShockPct: 60, targetFloorUsd: 2500 } },
    ],
  },
  {
    id: "solana_rwa",
    name: "Pay Any Token & RWAs",
    tagline: "Check fiat-to-USDC merchant payments and tokenized stock/RWA portfolio hedges",
    src: "/sims/solana_rwa.html",
    category: "solana",
    keywords: ["pay", "merchant", "fiat", "eur", "gbp", "ngn", "usdc", "rwa", "stock", "treasury", "gold", "commodity", "hedge", "etf"],
    brief:
      "Two-mode consumer Solana utility: 'pay' checks whether a customer can pay a merchant priced in EUR/GBP/CAD/AUD/MYR/NGN/PHP using a long-tail token settled to USDC within maxSlippagePct; " +
      "'rwa' simulates hedging volatile crypto with CoinGecko-tracked Real World Assets (tokenized stocks, treasuries, commodities) keeping drawdown <= 20%.",
    params: [
      {
        key: "mode",
        label: "Mode",
        control: "select",
        default: "pay",
        options: [
          { value: "pay", label: "Pay with any token" },
          { value: "rwa", label: "RWA hedge test" },
        ],
      },
      { key: "merchantAmount", label: "Merchant bill", control: "dial", min: 5, max: 500000, step: 5, default: 120, showIf: { key: "mode", equals: "pay" } },
      {
        key: "currency",
        label: "Merchant currency",
        control: "select",
        default: "EUR",
        showIf: { key: "mode", equals: "pay" },
        options: [
          { value: "EUR", label: "EUR" },
          { value: "GBP", label: "GBP" },
          { value: "CAD", label: "CAD" },
          { value: "AUD", label: "AUD" },
          { value: "MYR", label: "MYR" },
          { value: "NGN", label: "NGN" },
          { value: "PHP", label: "PHP" },
        ],
      },
      { key: "poolLiquidityUsd", label: "Token pool depth", control: "fader", min: 1000, max: 1000000, step: 1000, unit: "$", default: 120000, showIf: { key: "mode", equals: "pay" } },
      { key: "maxSlippagePct", label: "Max slippage", control: "fader", min: 0.2, max: 5, step: 0.1, unit: "%", default: 1.5, showIf: { key: "mode", equals: "pay" } },
      { key: "liveFxUsdPerUnit", label: "Live FX (USD/unit)", control: "fader", min: 0, max: 2, step: 0.001, unit: "$", default: 0, showIf: { key: "mode", equals: "pay" } },
      { key: "portfolioUsd", label: "Portfolio", control: "dial", min: 100, max: 500000, step: 100, unit: "$", default: 5000, showIf: { key: "mode", equals: "rwa" } },
      { key: "rwaSharePct", label: "RWA allocation", control: "fader", min: 0, max: 100, step: 5, unit: "%", default: 50, showIf: { key: "mode", equals: "rwa" } },
      { key: "cryptoShockPct", label: "Crypto shock", control: "fader", min: -80, max: 100, step: 5, unit: "%", default: -40, showIf: { key: "mode", equals: "rwa" } },
      { key: "rwaMovePct", label: "RWA move", control: "fader", min: -30, max: 50, step: 1, unit: "%", default: 4, showIf: { key: "mode", equals: "rwa" } },
    ],
    presets: [
      { id: "eur_coffee", label: "EUR 120 checkout", icon: "store", note: "Pay a EUR 120 invoice using a token with $120k pool liquidity.", params: { mode: "pay", merchantAmount: 120, currency: "EUR", poolLiquidityUsd: 120000, maxSlippagePct: 1.5 } },
      { id: "ngn_bill", label: "NGN 150,000 bill", icon: "coins", note: "Check if a thin $5k token pool can settle NGN 150k into USDC.", params: { mode: "pay", merchantAmount: 150000, currency: "NGN", poolLiquidityUsd: 5000, maxSlippagePct: 1.5 } },
      { id: "rwa_shield", label: "50% Tokenized Stocks", icon: "scale-balanced", note: "Half tokenized stocks/treasuries shields a -40% crypto drop under 20% drawdown.", params: { mode: "rwa", portfolioUsd: 5000, rwaSharePct: 50, cryptoShockPct: -40, rwaMovePct: 4 } },
    ],
  },
];

/**
 * AI-built benches. The browser registers the signed-in person's custom sims here so the
 * synchronous getSim() works everywhere in the UI. Server code must use resolveSim() (sims-server.ts)
 * instead, because a module-level registry would be shared between users there.
 */
const customRegistry = new Map<string, SimDef>();
export function registerCustomSims(list: SimDef[]) {
  for (const s of list) customRegistry.set(s.id, { ...s, custom: true });
}

export const getSim = (id: string) => SIMS.find((s) => s.id === id) ?? customRegistry.get(id);

export function defaultParams(params: ParamSpec[]): Record<string, ParamValue> {
  return Object.fromEntries(params.map((p) => [p.key, p.default]));
}

/**
 * Coerce and clamp model-supplied params against a spec.
 * Open-weight models regularly send numbers as strings ("6.2") or booleans as "true" — accept those.
 */
export function sanitizeParams(
  specs: ParamSpec[],
  input: Record<string, unknown>,
): { params: Record<string, ParamValue>; rejected: string[] } {
  const params: Record<string, ParamValue> = {};
  const rejected: string[] = [];
  for (const [k, raw] of Object.entries(input ?? {})) {
    const spec = specs.find((s) => s.key === k || s.key.toLowerCase() === k.toLowerCase());
    if (!spec) {
      rejected.push(k);
      continue;
    }
    if (spec.control === "toggle") {
      params[spec.key] = raw === true || raw === "true" || raw === 1 || raw === "on" || raw === "1";
    } else if (spec.control === "select") {
      const v = String(raw).toLowerCase();
      const opt = spec.options?.find((o) => o.value.toLowerCase() === v || o.label.toLowerCase() === v);
      if (opt) params[spec.key] = opt.value;
      else rejected.push(k);
    } else {
      const n = typeof raw === "number" ? raw : parseFloat(String(raw).replace(/[^0-9.\-]/g, ""));
      if (Number.isFinite(n)) {
        const lo = spec.min ?? -Infinity;
        const hi = spec.max ?? Infinity;
        params[spec.key] = Math.min(hi, Math.max(lo, n));
      } else rejected.push(k);
    }
  }
  return { params, rejected };
}

export function describeParams(specs: ParamSpec[]) {
  return specs
    .map((p) => {
      const range =
        p.control === "select"
          ? `one of ${p.options?.map((o) => `"${o.value}"`).join("|")}`
          : p.control === "toggle"
            ? "true|false"
            : `${p.min}–${p.max}${p.unit ? " " + p.unit : ""}`;
      return `- ${p.key} (${p.label}): ${range}, default ${JSON.stringify(p.default)}${p.showIf ? ` [only when ${p.showIf.key}=${p.showIf.equals}]` : ""}`;
    })
    .join("\n");
}

export function routeSim(text: string): string | null {
  const t = text.toLowerCase();
  let best: { id: string; score: number } | null = null;
  for (const s of SIMS) {
    const score = s.keywords.reduce((acc, k) => acc + (t.includes(k) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score)) best = { id: s.id, score };
  }
  return best?.id ?? null;
}
