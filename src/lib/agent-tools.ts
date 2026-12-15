/**
 * Autonomous CoinGecko + Solana RPC agent tool functions shared by `/api/chat` and `/api/agent`.
 * Calls the layered domain services via `getAppContainer()` so math and live market fetches stay grounded.
 */

import { nanoid } from "nanoid";
import { getAppContainer } from "@/core/container";
import { parseSolanaAddress } from "@/core/security";
import type { ParamValue } from "@/lib/sims";

export interface AgentTraceStep {
  readonly stepId: string;
  readonly tool: string;
  readonly title: string;
  readonly detail: string;
  readonly status: "done" | "warn";
}

export interface AgentRunOutcome {
  readonly simId: string;
  readonly dials: Record<string, ParamValue>;
  readonly runTest: boolean;
  readonly steps: readonly AgentTraceStep[];
  readonly reply: string;
  readonly rememberRule?: {
    readonly kind: "CONSTRAINT" | "INSIGHT" | "WIN";
    readonly sentence: string;
  };
}

/** What the live bar loaded on the bench, so the agent can talk about it. */
export interface LiveBenchContext {
  readonly benchId: string;
  readonly label: string;
  readonly summary: string;
  readonly source: string;
  readonly fetchedAtIso: string;
}

/** Keep only a short, plain-text live context from the browser; anything else is dropped. */
export function cleanLiveContext(raw: unknown): LiveBenchContext | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[<>]/g, "").slice(0, max).trim() : "");
  const ctx = {
    benchId: str(r.benchId, 60),
    label: str(r.label, 80),
    summary: str(r.summary, 900),
    source: str(r.source, 120),
    fetchedAtIso: str(r.fetchedAtIso, 40),
  };
  return ctx.benchId && ctx.label && ctx.summary ? ctx : null;
}

/** Popular Solana tickers the guest agent recognises in plain text. */
const KNOWN_TICKERS = [
  "BONK", "WIF", "JUP", "SOL", "POPCAT", "RAY", "PYTH", "JTO", "TRUMP", "MEW", "BOME", "PENGU", "FARTCOIN", "RENDER", "HNT", "ORCA", "W", "MOODENG", "GIGA", "MSOL", "JITOSOL",
];

/** The pool an LP question is about: a named token, else SOL/USDC. */
function lpPoolQuery(prompt: string): string {
  const token = pickTokenQuery(prompt);
  return token && token !== "SOL" ? token : "SOL USDC";
}

/** Turn a sentence into the token it is about: a mint, a $TICKER, a known name, or null. */
export function pickTokenQuery(prompt: string): string | null {
  const mint = prompt.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/);
  if (mint) return mint[0];
  const dollar = prompt.match(/\$([A-Za-z][A-Za-z0-9]{1,11})\b/);
  if (dollar) return dollar[1].toUpperCase();
  const words = prompt.toUpperCase().match(/[A-Z0-9]+/g) ?? [];
  for (const w of words) {
    if (w !== "W" && KNOWN_TICKERS.includes(w)) return w;
  }
  return null;
}

const KNOWN_SOLANA_MINTS: Readonly<Record<string, string>> = {
  SOL: "So11111111111111111111111111111111111111112",
  JUP: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  BONK: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  USDC: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  WIF: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
};

const DEFAULT_SOL_USDC_POOL = "58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2";

function extractDollarAmount(prompt: string, fallback: number): number {
  const match = prompt.match(/\$\s*([0-9][0-9,]*(?:\.[0-9]+)?)/);
  if (!match) return fallback;
  const parsed = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function extractPercentMove(prompt: string, fallback: number): number {
  const dropMatch = prompt.match(/(?:drop|crash|fall|down)\s*(?:by\s*)?([0-9]{1,2})\s*%/i);
  if (dropMatch) return -Math.min(80, Math.max(5, Number(dropMatch[1])));
  const signedMatch = prompt.match(/([+-]?[0-9]{1,3})\s*%/);
  if (signedMatch) {
    const valNum = Number(signedMatch[1]);
    if (Number.isFinite(valNum)) return Math.max(-80, Math.min(200, valNum));
  }
  return fallback;
}

/**
 * Inspect any Solana token by mint address, ticker, or name using CoinGecko pools + Solana RPC authorities.
 */
export async function inspectSolanaTokenForAgent(rawQuery: string, buyUsd = 250) {
  const correlationId = `agent-${nanoid(8)}`;
  const { tokenSafetyService } = getAppContainer();
  const trimmed = rawQuery.trim();
  const directMint = parseSolanaAddress(trimmed);
  let resolvedMint = directMint;
  let searchPoolName: string | null = null;

  if (!resolvedMint) {
    const upperToken = trimmed.replace(/^\$/, "").toUpperCase();
    if (KNOWN_SOLANA_MINTS[upperToken]) {
      resolvedMint = KNOWN_SOLANA_MINTS[upperToken];
    } else {
      try {
        const searchHits = await tokenSafetyService.searchSolanaTokens({ query: trimmed }, correlationId);
        const leadHit = searchHits.hits[0];
        if (leadHit?.tokenAddress) {
          resolvedMint = leadHit.tokenAddress;
          searchPoolName = leadHit.pairLabel;
        }
      } catch {
        resolvedMint = null;
      }
    }
  }

  if (!resolvedMint) {
    return {
      ok: false as const,
      simId: "solana_preswap",
      symbol: trimmed.replace(/^\$/, "").toUpperCase() || "token",
      error: `I couldn't find a Solana token called ${trimmed || "that"}. Try its ticker, like BONK, or paste its mint address.`,
    };
  }

  const targetMint = resolvedMint;
  try {
    const assessment = await tokenSafetyService.assessTokenSafety({ address: targetMint, buyUsd }, correlationId);
    return {
      ok: true as const,
      simId: "solana_preswap",
      symbol: assessment.symbol,
      name: assessment.name,
      address: assessment.address,
      safetyGrade: assessment.safetyGrade,
      liquidityUsd: assessment.totalReserveUsd,
      slippagePct: assessment.estimatedSlippagePct,
      mintAuthorityRevoked: assessment.mintAuthorityRevoked,
      freezeAuthorityRevoked: assessment.freezeAuthorityRevoked,
      top10HoldersPct: assessment.top10HoldersPct,
      plainSummary: assessment.plainSummary,
      priceMotion: assessment.priceMotion?.plainLabel ?? null,
      sourceTier: assessment.sourceTier,
      poolName: searchPoolName ?? assessment.topPool?.pairLabel ?? `${assessment.symbol}/USDC`,
      params: assessment.workbenchParams,
      runTest: true,
    };
  } catch (caught) {
    // Never invent numbers: a failed live lookup is reported as failed.
    const reason = caught instanceof Error ? caught.message : "the live lookup failed";
    return {
      ok: false as const,
      simId: "solana_preswap",
      symbol: trimmed.replace(/^\$/, "").toUpperCase() || "token",
      error: `I couldn't load live numbers for ${trimmed || "that token"} just now (${reason}). Try again in a moment, or paste its mint address.`,
    };
  }
}

/**
 * Inspect live CoinGecko DEX pool depth, 24h volume, and 30d OHLCV volatility for LP vs Hold simulations.
 */
export async function inspectPoolOhlcvForAgent(
  poolOrTicker: string,
  depositUsd = 1000,
  priceMovePct = -35,
  days = 30,
) {
  const correlationId = `agent-${nanoid(8)}`;
  const { poolSimulationService, tokenSafetyService } = getAppContainer();
  let poolAddress = parseSolanaAddress(poolOrTicker.trim()) ?? DEFAULT_SOL_USDC_POOL;

  if (!parseSolanaAddress(poolOrTicker.trim()) && poolOrTicker.trim().length > 1) {
    try {
      const searchHits = await tokenSafetyService.searchSolanaTokens({ query: poolOrTicker }, correlationId);
      if (searchHits.hits[0]?.poolAddress) {
        poolAddress = searchHits.hits[0].poolAddress;
      }
    } catch {
      poolAddress = DEFAULT_SOL_USDC_POOL;
    }
  }

  try {
    const model = await poolSimulationService.simulatePoolReality(
      { address: poolAddress, depositUsd, priceMovePct, days },
      correlationId,
    );
    return {
      ok: true as const,
      simId: "solana_lp",
      poolName: model.poolName,
      reserveUsd: model.reserveUsd,
      volume24hUsd: model.volume24hUsd,
      historicalVolatilityPct: model.historicalVolatilityPct,
      impermanentLossPct: model.impermanentLossPct,
      projectedFeeUsd: model.projectedFeeUsd,
      lpNetVsHoldUsd: model.lpNetVsHoldUsd,
      beatsHolding: model.beatsHolding,
      plainSummary: model.plainSummary,
      sourceTier: model.sourceTier,
      params: model.workbenchParams,
      runTest: true,
    };
  } catch (caught) {
    const reason = caught instanceof Error ? caught.message : "the live lookup failed";
    return {
      ok: false as const,
      simId: "solana_lp",
      error: `I couldn't load live pool numbers for ${poolOrTicker} just now (${reason}). Try again in a moment, or paste the pool address.`,
    };
  }
}

/**
 * Quote live CoinGecko fiat FX rates + Tokenized Real World Asset comparisons for Pay/RWA checks.
 */
export async function quoteFiatAndRwaForAgent(options: {
  readonly mode?: "pay" | "rwa";
  readonly currency?: string;
  readonly merchantAmount?: number;
  readonly cryptoShockPct?: number;
}) {
  const correlationId = `agent-${nanoid(8)}`;
  const { poolSimulationService } = getAppContainer();
  const mode = options.mode ?? "pay";
  const currency = (options.currency ?? "EUR").toUpperCase();
  const merchantAmount = options.merchantAmount ?? 120;
  const cryptoShockPct = options.cryptoShockPct ?? -40;

  let fxRate = currency === "EUR" ? 1.074 : currency === "GBP" ? 1.265 : currency === "NGN" ? 0.00064 : 1.0;
  let rwaCount = 4;
  let leadRwaLabel = "OUSG / Tokenized T-Bills";
  let liveFx = false;
  let liveRwa = false;

  try {
    const [fxRates, rwaList] = await Promise.all([
      poolSimulationService.getLiveFiatRates(correlationId),
      poolSimulationService.listRwaComparison(correlationId),
    ]);
    if (fxRates.usdPerFiatUnit[currency]) {
      fxRate = fxRates.usdPerFiatUnit[currency];
      liveFx = true;
    }
    if (rwaList.items.length > 0) {
      liveRwa = true;
      rwaCount = rwaList.items.length;
      leadRwaLabel = `${rwaList.items[0].symbol} ($${rwaList.items[0].priceUsd.toFixed(2)})`;
    }
  } catch {
    // Rough built-in rates stay, and the summary says they are not live.
  }

  if (mode === "rwa") {
    const rwaParams: Record<string, ParamValue> = {
      mode: "rwa",
      portfolioUsd: 5000,
      rwaSharePct: 50,
      cryptoShockPct,
      rwaMovePct: 4,
    };
    return {
      ok: true as const,
      simId: "solana_rwa",
      mode: "rwa" as const,
      leadRwaLabel,
      rwaCount,
      params: rwaParams,
      plainSummary: liveRwa
        ? `Loaded ${rwaCount} live CoinGecko RWA markets (lead: ${leadRwaLabel}). The bench now tests a 50% tokenized treasury mix against a ${cryptoShockPct}% crypto drop.`
        : `Live RWA markets didn't load just now, so the bench uses example numbers for a 50% treasury mix against a ${cryptoShockPct}% crypto drop.`,
      runTest: true,
    };
  }

  const usdcDue = Number((merchantAmount * fxRate).toFixed(2));
  const payParams: Record<string, ParamValue> = {
    mode: "pay",
    merchantAmount,
    currency,
    liveFxUsdPerUnit: fxRate,
    poolLiquidityUsd: 120_000,
    maxSlippagePct: 1.5,
  };
  return {
    ok: true as const,
    simId: "solana_rwa",
    mode: "pay" as const,
    currency,
    merchantAmount,
    fxRate,
    usdcDue,
    params: payParams,
    plainSummary: liveFx
      ? `${currency} ${merchantAmount.toLocaleString()} converts to about $${usdcDue} USDC at CoinGecko's live rate (1 ${currency} = $${fxRate.toFixed(4)}).`
      : `${currency} ${merchantAmount.toLocaleString()} is about $${usdcDue} USDC at a rough built-in rate, because the live rate didn't load just now.`,
    runTest: true,
  };
}

/**
 * Inspect Solana wallet balances or run a portfolio crash stress test using live RPC + CoinGecko pricing.
 */
export async function inspectWalletExposureForAgent(walletQuery: string, solShockPct = -35) {
  const correlationId = `agent-${nanoid(8)}`;
  const { walletDigestService } = getAppContainer();
  const parsedWallet = parseSolanaAddress(walletQuery.trim());

  if (parsedWallet) {
    try {
      const digest = await walletDigestService.buildWalletDigest({ wallet: parsedWallet }, correlationId);
      const safePortfolio = Math.max(100, Math.round(digest.totalValueUsd || 2500));
      return {
        ok: true as const,
        simId: "solana_wallet",
        wallet: digest.walletAddress,
        totalUsd: safePortfolio,
        holdingsCount: digest.holdingsCount,
        plainSummary:
          digest.plainEnglishNotes.join(" ") ||
          `Loaded ${digest.holdingsCount} wallet assets ($${safePortfolio.toLocaleString()}) with ${digest.stableSharePct}% stablecoins.`,
        params: {
          ...digest.workbenchParams,
          solShockPct,
          targetFloorUsd: Math.round(safePortfolio * 0.72),
        },
        runTest: true,
      };
    } catch {
      // fall through cleanly to structured portfolio check
    }
  }

  return {
    ok: false as const,
    simId: "solana_wallet",
    error: parsedWallet
      ? "I couldn't read that wallet just now. Try again in a moment."
      : "Paste a Solana wallet address (it looks like a long string of letters and numbers), or use Connect Wallet on the Wallet bench.",
  };
}

/**
 * Multi-step autonomous agent pipeline for instant natural-language execution on live CoinGecko & Solana RPC.
 */
export async function runAutonomousAgentPipeline(options: {
  readonly prompt: string;
  readonly currentSimId: string;
  readonly memoryOn: boolean;
  readonly live?: LiveBenchContext | null;
}): Promise<AgentRunOutcome> {
  const live = options.live && options.live.benchId === options.currentSimId ? options.live : null;
  const prompt = options.prompt.trim();
  const lower = prompt.toLowerCase();

  // Handle post-test automatic summary requests succinctly without re-running another test loop
  if (prompt.startsWith("[test]")) {
    try {
      const parsed = JSON.parse(prompt.slice(6).trim()) as {
        passed?: boolean;
        summary?: string;
        failureReason?: string;
      };
      const sourceLine = live
        ? `These dials started from live numbers for ${live.label} (${live.source}). If you changed a dial since, this run tests your what-if.`
        : "These are the numbers on your dials, so this is a what-if, not live market data. Load a token from the live bar to test real numbers.";
      const verdictText = parsed.passed
        ? `Passed: ${parsed.summary ?? "it stays inside the safety limits."} ${sourceLine}`
        : `Flagged: ${parsed.failureReason || parsed.summary || "it goes past a safety limit."} ${sourceLine}`;
      return {
        simId: options.currentSimId,
        dials: {},
        runTest: false,
        steps: [
          {
            stepId: nanoid(6),
            tool: "deterministic_verify",
            title: parsed.passed ? "Deterministic check PASSED" : "Deterministic risk FLAGGED",
            detail: parsed.summary ?? parsed.failureReason ?? "Verified in browser sandbox.",
            status: parsed.passed ? "done" : "warn",
          },
        ],
        reply: verdictText,
      };
    } catch {
      // ignore malformed JSON
    }
  }

  // Remember explicit user rule requests
  if (/\b(remember|never buy|rule)\b/.test(lower)) {
    const minDepthMatch = prompt.match(/\$\s*([0-9]+)\s*k/i);
    const ruleSentence = minDepthMatch
      ? `Never swap into Solana pools under $${minDepthMatch[1]}k liquidity or with active freeze authority.`
      : `Enforce trader rule: "${prompt.slice(0, 120)}" across future Solana checks.`;
    return {
      simId: options.currentSimId,
      dials: minDepthMatch ? { liquidityUsd: Number(minDepthMatch[1]) * 1000, freezeRevoked: true } : {},
      runTest: false,
      steps: [
        {
          stepId: nanoid(6),
          tool: "remember",
          title: "Saved rule to My checks",
          detail: ruleSentence,
          status: "done",
        },
      ],
      reply: `Saved to My checks: "${ruleSentence}" Every new sheet will automatically apply this safety limit.`,
      rememberRule: { kind: "CONSTRAINT", sentence: ruleSentence },
    };
  }

  // LP vs Hold intent
  if (/\b(lp|liquidity provider|provide liquidity|impermanent|fee tier|raydium|orca)\b/.test(lower)) {
    const depositUsd = extractDollarAmount(prompt, 1000);
    const movePct = extractPercentMove(prompt, -35);
    const poolResult = await inspectPoolOhlcvForAgent(lpPoolQuery(prompt), depositUsd, movePct, 30);
    if (!poolResult.ok) {
      return {
        simId: poolResult.simId,
        dials: {},
        runTest: false,
        steps: [{ stepId: nanoid(6), tool: "fetch_pool_ohlcv", title: "Live pool data didn't load", detail: poolResult.error, status: "warn" }],
        reply: poolResult.error,
      };
    }
    return {
      simId: poolResult.simId,
      dials: poolResult.params,
      runTest: true,
      steps: [
        {
          stepId: nanoid(6),
          tool: "fetch_pool_ohlcv",
          title: `Fetched CoinGecko OHLCV · ${poolResult.poolName}`,
          detail: `TVL $${poolResult.reserveUsd.toLocaleString()} · 24h Vol $${poolResult.volume24hUsd.toLocaleString()} · 30d Volatility ${poolResult.historicalVolatilityPct}%`,
          status: "done",
        },
        {
          stepId: nanoid(6),
          tool: "set_dials",
          title: `Populated LP dials & launched -${Math.abs(movePct)}% stress test`,
          detail: poolResult.plainSummary,
          status: poolResult.beatsHolding ? "done" : "warn",
        },
      ],
      reply: `${poolResult.plainSummary} I loaded CoinGecko's live ${poolResult.poolName} pool parameters onto the workbench and ran the 30-day deterministic simulation.`,
      rememberRule: options.memoryOn && poolResult.beatsHolding
        ? { kind: "WIN", sentence: `${poolResult.poolName} projected +$${poolResult.projectedFeeUsd} fees vs ${poolResult.impermanentLossPct}% IL at ${movePct}% price move.` }
        : undefined,
    };
  }

  // Pay / FX / RWA intent
  if (/\b(eur|gbp|ngn|cad|aud|myr|php|pay|paying|payment|rwa|t-bills?|stocks?|hedge)\b/.test(lower)) {
    const currencyMatch = prompt.match(/\b(EUR|GBP|CAD|AUD|MYR|NGN|PHP)\b/i);
    const amountMatch = prompt.match(/(?:EUR|GBP|CAD|AUD|MYR|NGN|PHP)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i);
    const isRwa = /\b(rwa|stocks?|t-bills?|hedge)\b/.test(lower);
    const quote = await quoteFiatAndRwaForAgent({
      mode: isRwa ? "rwa" : "pay",
      currency: currencyMatch ? currencyMatch[1].toUpperCase() : "EUR",
      merchantAmount: amountMatch ? Number(amountMatch[1].replace(/,/g, "")) : 120,
      cryptoShockPct: extractPercentMove(prompt, -40),
    });
    return {
      simId: quote.simId,
      dials: quote.params,
      runTest: true,
      steps: [
        {
          stepId: nanoid(6),
          tool: "quote_fiat_or_rwa",
          title: quote.mode === "pay" ? "CoinGecko Live FX + Pool Quote" : "CoinGecko RWA Markets Comparison",
          detail: quote.plainSummary,
          status: "done",
        },
      ],
      reply: `${quote.plainSummary} Dials updated and deterministic checkout/hedge test running on the workbench.`,
    };
  }

  // Wallet digest / exposure crash drill intent
  if (/\b(wallet|phantom|portfolio|holdings|exposure)\b/.test(lower)) {
    const addressMatch = prompt.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/);
    const shock = extractPercentMove(prompt, -35);
    const digest = await inspectWalletExposureForAgent(addressMatch ? addressMatch[0] : "", shock);
    if (!digest.ok) {
      return {
        simId: digest.simId,
        dials: {},
        runTest: false,
        steps: [{ stepId: nanoid(6), tool: "inspect_wallet_exposure", title: "Need a wallet address", detail: digest.error, status: "warn" }],
        reply: digest.error,
      };
    }
    return {
      simId: digest.simId,
      dials: digest.params,
      runTest: true,
      steps: [
        {
          stepId: nanoid(6),
          tool: "inspect_wallet_exposure",
          title: `Solana RPC + CoinGecko Spot Audit (${digest.holdingsCount} assets)`,
          detail: digest.plainSummary,
          status: "done",
        },
      ],
      reply: `${digest.plainSummary} I loaded the asset mix onto your Wallet Crash bench and triggered the ${shock}% shock test.`,
    };
  }

  // Default: Pre-swap token safety inspection (token names, $TICKER, mint addresses).
  const isThinMemePrompt = /\b(rug|rugs|moon|scam|thin)\b/.test(lower);
  const buyUsd = extractDollarAmount(prompt, isThinMemePrompt ? 500 : 250);
  const named = pickTokenQuery(prompt);

  if (!named) {
    if (live) {
      return {
        simId: options.currentSimId,
        dials: {},
        runTest: false,
        steps: [{ stepId: nanoid(6), tool: "live_bench", title: `Live data on the bench: ${live.label}`, detail: live.summary, status: "done" }],
        reply: `You have ${live.label} loaded with live numbers. ${live.summary} Press Run test to check a swap, change a dial to try a what-if, or name another token.`,
      };
    }
    return {
      simId: options.currentSimId,
      dials: {},
      runTest: false,
      steps: [],
      reply: "Which token should I check? Type a name like BONK, pick one from Browse more tokens, or paste its mint address.",
    };
  }
  const queryToken = named;

  const inspection = await inspectSolanaTokenForAgent(queryToken, buyUsd);
  if (!inspection.ok) {
    return {
      simId: inspection.simId,
      dials: {},
      runTest: false,
      steps: [{ stepId: nanoid(6), tool: "inspect_solana_token", title: "Live data didn't load", detail: inspection.error, status: "warn" }],
      reply: inspection.error,
    };
  }
  return {
    simId: inspection.simId,
    dials: inspection.params,
    runTest: true,
    steps: [
      {
        stepId: nanoid(6),
        tool: "inspect_solana_token",
        title: `CoinGecko Pool + Solana RPC · $${inspection.symbol}`,
        detail: `Pool ${inspection.poolName} ($${inspection.liquidityUsd.toLocaleString()} depth) · Mint ${inspection.mintAuthorityRevoked ? "Revoked" : "Active"} · Freeze ${inspection.freezeAuthorityRevoked ? "Revoked" : "Active"}`,
        status: inspection.safetyGrade === "safe" ? "done" : "warn",
      },
      {
        stepId: nanoid(6),
        tool: "set_dials",
        title: "Synced live CoinGecko metrics & ran slippage math",
        detail: `Estimated AMM slippage for $${buyUsd}: ~${inspection.slippagePct}% (${inspection.safetyGrade})`,
        status: inspection.safetyGrade === "safe" ? "done" : "warn",
      },
    ],
    reply: `${inspection.symbol} (live from CoinGecko and Solana): ${inspection.plainSummary} A $${buyUsd} buy into $${inspection.liquidityUsd.toLocaleString()} of liquidity costs about ${inspection.slippagePct}% in slippage. I put these numbers on the dials and started a test.`,
  };
}
