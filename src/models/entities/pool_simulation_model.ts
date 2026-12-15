/**
 * Domain model and math invariants for Solana LP Reality Check and RWA/Pay-Any-Token simulations.
 * Imports nothing from the rest of the project.
 */

export interface PoolSimulationModel {
  readonly poolAddress: string;
  readonly poolName: string;
  readonly baseSymbol: string;
  readonly quoteSymbol: string;
  readonly reserveUsd: number;
  readonly volume24hUsd: number;
  readonly feeTierPct: number;
  readonly estimatedDailyFeeAprPct: number;
  readonly historicalVolatilityPct: number;
  readonly depositUsd: number;
  readonly horizonDays: number;
  readonly expectedPriceMovePct: number;
  readonly impermanentLossPct: number;
  readonly projectedFeeUsd: number;
  readonly lpNetVsHoldUsd: number;
  readonly beatsHolding: boolean;
  readonly plainSummary: string;
  readonly sourceTier: "pro" | "demo" | "public_fallback";
  readonly workbenchParams: {
    readonly depositUsd: number;
    readonly poolTvlUsd: number;
    readonly dailyVolumeUsd: number;
    readonly feeTierPct: number;
    readonly priceMovePct: number;
    readonly days: number;
  };
}

export interface RwaComparisonItem {
  readonly id: string;
  readonly symbol: string;
  readonly name: string;
  readonly assetType: string;
  readonly priceUsd: number;
  readonly priceChange24hPct: number;
  readonly volume24hUsd: number;
}

/**
 * Compute constant-product 50/50 AMM impermanent loss ratio for a relative price change factor r > 0.
 * Takes priceRatio (e.g. 0.65 for -35% drop, 1.5 for +50% gain). Returns negative or zero fraction (e.g. -0.0572).
 */
export function computeImpermanentLossFraction(priceRatio: number): number {
  if (!Number.isFinite(priceRatio) || priceRatio <= 0) return -1;
  const il = (2 * Math.sqrt(priceRatio)) / (1 + priceRatio) - 1;
  return Number(Math.min(0, il).toFixed(6));
}

/**
 * Compute annualized volatility percentage from daily close prices.
 * Takes array of positive closing prices in chronological or reverse order.
 * Returns annualized volatility percentage, defaulting to 45% if fewer than 3 samples.
 */
export function computeAnnualizedVolatilityPct(closes: readonly number[]): number {
  const valid = closes.filter((closePrice) => Number.isFinite(closePrice) && closePrice > 0);
  if (valid.length < 3) return 45;
  const logReturns: number[] = [];
  for (let i = 1; i < valid.length; i += 1) {
    logReturns.push(Math.log(valid[i] / valid[i - 1]));
  }
  const mean = logReturns.reduce((acc, item) => acc + item, 0) / logReturns.length;
  const variance =
    logReturns.reduce((acc, item) => acc + Math.pow(item - mean, 2), 0) /
    Math.max(1, logReturns.length - 1);
  const dailyStd = Math.sqrt(variance);
  return Number((dailyStd * Math.sqrt(365) * 100).toFixed(1));
}

/**
 * Simulate 50/50 LP position vs holding the initial tokens across horizonDays.
 * Takes depositUsd, poolTvlUsd, dailyVolumeUsd, feeTierPct, priceMovePct, and days.
 * Returns impermanentLossPct, projectedFeeUsd, lpNetVsHoldUsd, and beatsHolding.
 */
export function simulateLpVsHold(inputs: {
  readonly depositUsd: number;
  readonly poolTvlUsd: number;
  readonly dailyVolumeUsd: number;
  readonly feeTierPct: number;
  readonly priceMovePct: number;
  readonly days: number;
}): {
  readonly impermanentLossPct: number;
  readonly projectedFeeUsd: number;
  readonly lpNetVsHoldUsd: number;
  readonly beatsHolding: boolean;
  readonly estimatedDailyFeeAprPct: number;
} {
  const safeTvl = Math.max(inputs.poolTvlUsd, inputs.depositUsd, 1);
  const poolShare = inputs.depositUsd / safeTvl;
  const dailyPoolFees = inputs.dailyVolumeUsd * (inputs.feeTierPct / 100);
  const projectedFeeUsd = Number((dailyPoolFees * poolShare * inputs.days).toFixed(2));
  const estimatedDailyFeeAprPct = Number(((dailyPoolFees * 365) / safeTvl * 100).toFixed(2));

  const ratio = Math.max(0.05, 1 + inputs.priceMovePct / 100);
  const ilFraction = computeImpermanentLossFraction(ratio);
  const impermanentLossPct = Number((Math.abs(ilFraction) * 100).toFixed(2));
  const holdValue = inputs.depositUsd * (0.5 * ratio + 0.5);
  const lpValueBeforeFees = holdValue * (1 + ilFraction);
  const lpNetVsHoldUsd = Number((lpValueBeforeFees + projectedFeeUsd - holdValue).toFixed(2));

  return {
    impermanentLossPct,
    projectedFeeUsd,
    lpNetVsHoldUsd,
    beatsHolding: lpNetVsHoldUsd >= 0,
    estimatedDailyFeeAprPct,
  };
}
