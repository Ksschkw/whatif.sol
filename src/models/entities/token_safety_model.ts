/**
 * Domain model and deterministic safety invariants for pre-swap Solana token checks.
 * Imports nothing from the rest of the project.
 */

export type SafetyGrade = "safe" | "caution" | "danger";

export interface PoolSnapshot {
  readonly poolAddress: string;
  readonly dexName: string;
  readonly pairLabel: string;
  readonly baseSymbol: string;
  readonly quoteSymbol: string;
  readonly reserveUsd: number;
  readonly volume24hUsd: number;
  readonly poolCreatedAtIso: string | null;
  readonly poolAgeHours: number | null;
  readonly buys24h: number;
  readonly sells24h: number;
  readonly priceChange24hPct: number | null;
  readonly feeRatePct: number;
}

export interface TokenSafetyAssessment {
  readonly address: string;
  readonly symbol: string;
  readonly name: string;
  readonly priceUsd: number;
  readonly marketCapUsd: number | null;
  readonly fdvUsd: number | null;
  readonly totalReserveUsd: number;
  readonly volume24hUsd: number;
  readonly mintAuthorityRevoked: boolean | null;
  readonly freezeAuthorityRevoked: boolean | null;
  readonly top10HoldersPct: number | null;
  readonly top1HolderPct: number | null;
  readonly gtScore: number | null;
  readonly buyTradeUsd: number;
  readonly estimatedSlippagePct: number;
  readonly sellPressurePct: number;
  readonly poolAgeHours: number | null;
  readonly safetyGrade: SafetyGrade;
  readonly plainSummary: string;
  readonly findings: readonly string[];
  readonly priceMotion: {
    readonly velocityPctPerHour: number;
    readonly accelerationPctPerHour2: number;
    readonly trend: "rising" | "falling" | "flat";
    readonly pace: "speeding_up" | "slowing_down" | "steady" | "turning";
    readonly plainLabel: string;
    readonly plainSentence: string;
    readonly windowHours: number;
    readonly fallingFaster: boolean;
  } | null;
  readonly topPool: PoolSnapshot | null;
  readonly sourceTier: "pro" | "demo" | "public_fallback";
  readonly fetchedAtIso: string;
  readonly workbenchParams: {
    readonly tradeUsd: number;
    readonly liquidityUsd: number;
    readonly top10Pct: number;
    readonly sellPressurePct: number;
    readonly poolAgeDays: number;
    readonly mintRevoked: boolean;
    readonly freezeRevoked: boolean;
  };
}

/**
 * Estimate constant-product AMM price impact percentage for a trade size against pool liquidity.
 * Assumes equal-value dual-sided reserves (one side = reserveUsd / 2).
 * Takes buyTradeUsd and reserveUsd. Returns bounded slippage percentage (0..100).
 */
export function estimateAmmSlippagePct(buyTradeUsd: number, reserveUsd: number): number {
  if (!Number.isFinite(buyTradeUsd) || buyTradeUsd <= 0) return 0;
  if (!Number.isFinite(reserveUsd) || reserveUsd <= 0) return 100;
  const effectiveSideLiquidity = reserveUsd / 2;
  const impact = (buyTradeUsd / (effectiveSideLiquidity + buyTradeUsd)) * 100;
  return Number(Math.min(100, Math.max(0, impact)).toFixed(2));
}

/**
 * Compute sell share percentage from 24h buy and sell trade counts.
 * Takes buys24h and sells24h. Returns percentage 0..100 (defaults to 50 when no trades).
 */
export function computeSellPressurePct(buys24h: number, sells24h: number): number {
  const safeBuys = Math.max(0, buys24h);
  const safeSells = Math.max(0, sells24h);
  const totalTrades = safeBuys + safeSells;
  if (totalTrades === 0) return 50;
  return Number(((safeSells / totalTrades) * 100).toFixed(1));
}

/**
 * Derive plain-English consumer safety grade and findings from verified onchain metrics.
 * Takes pre-computed token safety inputs. Returns SafetyGrade, findings list, and plain summary.
 */
export function evaluateTokenSafety(inputMetrics: {
  readonly symbol: string;
  readonly buyTradeUsd: number;
  readonly totalReserveUsd: number;
  readonly estimatedSlippagePct: number;
  readonly mintAuthorityRevoked: boolean | null;
  readonly freezeAuthorityRevoked: boolean | null;
  readonly top10HoldersPct: number | null;
  readonly poolAgeHours: number | null;
  readonly sellPressurePct: number;
  readonly priceMotion?: { readonly plainLabel: string; readonly plainSentence: string; readonly fallingFaster: boolean } | null;
}): {
  readonly safetyGrade: SafetyGrade;
  readonly findings: readonly string[];
  readonly plainSummary: string;
} {
  const findings: string[] = [];
  let dangerCount = 0;
  let cautionCount = 0;

  if (inputMetrics.freezeAuthorityRevoked === false) {
    dangerCount += 1;
    findings.push("Freeze authority is still active: the token creator could freeze wallets from selling.");
  } else if (inputMetrics.freezeAuthorityRevoked === true) {
    findings.push("Freeze authority is revoked: nobody can freeze your wallet balance.");
  }

  if (inputMetrics.mintAuthorityRevoked === false) {
    cautionCount += 1;
    findings.push("Mint authority is still active: new supply can be printed by the issuer.");
  } else if (inputMetrics.mintAuthorityRevoked === true) {
    findings.push("Mint authority is revoked: total token supply is fixed.");
  }

  if (inputMetrics.totalReserveUsd < 10000) {
    dangerCount += 1;
    findings.push(`Liquidity is very thin ($${Math.round(inputMetrics.totalReserveUsd).toLocaleString()}): even a small sell can crash the price.`);
  } else if (inputMetrics.totalReserveUsd < 50000) {
    cautionCount += 1;
    findings.push(`Moderate liquidity ($${Math.round(inputMetrics.totalReserveUsd).toLocaleString()}): watch slippage on larger orders.`);
  } else {
    findings.push(`Healthy pool liquidity ($${Math.round(inputMetrics.totalReserveUsd).toLocaleString()}).`);
  }

  if (inputMetrics.estimatedSlippagePct >= 5) {
    dangerCount += 1;
    findings.push(`A $${inputMetrics.buyTradeUsd.toLocaleString()} swap would move the price by ${inputMetrics.estimatedSlippagePct}%.`);
  } else if (inputMetrics.estimatedSlippagePct >= 1.5) {
    cautionCount += 1;
    findings.push(`A $${inputMetrics.buyTradeUsd.toLocaleString()} swap moves the price by about ${inputMetrics.estimatedSlippagePct}%.`);
  }

  if (inputMetrics.top10HoldersPct !== null && inputMetrics.top10HoldersPct >= 50) {
    dangerCount += 1;
    findings.push(`Top 10 wallets hold ${inputMetrics.top10HoldersPct.toFixed(1)}% of supply, creating high whale dump risk.`);
  } else if (inputMetrics.top10HoldersPct !== null && inputMetrics.top10HoldersPct >= 30) {
    cautionCount += 1;
    findings.push(`Top 10 wallets hold ${inputMetrics.top10HoldersPct.toFixed(1)}% of supply.`);
  }

  if (inputMetrics.poolAgeHours !== null && inputMetrics.poolAgeHours < 24) {
    cautionCount += 1;
    findings.push(`Pool is less than 1 day old (${inputMetrics.poolAgeHours.toFixed(1)} hours).`);
  }

  if (inputMetrics.sellPressurePct >= 65) {
    cautionCount += 1;
    findings.push(`Recent trades skew heavily toward selling (${inputMetrics.sellPressurePct}% sells over 24h).`);
  }

  if (inputMetrics.priceMotion) {
    if (inputMetrics.priceMotion.fallingFaster) {
      cautionCount += 1;
      findings.push(`${inputMetrics.priceMotion.plainSentence} Buying now means stepping into a drop that is still speeding up.`);
    } else {
      findings.push(inputMetrics.priceMotion.plainSentence);
    }
  }

  const safetyGrade: SafetyGrade = dangerCount > 0 ? "danger" : cautionCount > 0 ? "caution" : "safe";
  const plainSummary =
    safetyGrade === "safe"
      ? `${inputMetrics.symbol} looks clear for a $${inputMetrics.buyTradeUsd.toLocaleString()} swap with ${inputMetrics.estimatedSlippagePct}% estimated slippage.`
      : safetyGrade === "caution"
        ? `${inputMetrics.symbol} has ${cautionCount} caution flag(s) to check before swapping $${inputMetrics.buyTradeUsd.toLocaleString()}.`
        : `${inputMetrics.symbol} carries ${dangerCount} high-risk red flag(s) for a $${inputMetrics.buyTradeUsd.toLocaleString()} swap.`;

  const motionNote = inputMetrics.priceMotion ? ` Price right now: ${inputMetrics.priceMotion.plainLabel}.` : "";

  return { safetyGrade, findings, plainSummary: `${plainSummary}${motionNote}` };
}
