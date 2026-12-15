/**
 * Business logic for Solana LP Reality Check and CoinGecko RWA hedging feeds.
 * Never imports another service, router, or database driver.
 */

import type { AppConfig } from "../core/config.ts";
import { NotFoundError, ValidationError } from "../core/errors.ts";
import {
  computeAnnualizedVolatilityPct,
  simulateLpVsHold,
  type PoolSimulationModel,
  type RwaComparisonItem,
} from "../models/entities/pool_simulation_model.ts";
import type { CoinGeckoMarketCrud } from "../crud/coingecko_market_crud.ts";
import type { ValidatedPoolCheckInput } from "../schemas/pool_simulation_schema.ts";

export class PoolSimulationService {
  private readonly config: AppConfig;
  private readonly marketCrud: CoinGeckoMarketCrud;

  constructor(config: AppConfig, marketCrud: CoinGeckoMarketCrud) {
    this.config = config;
    this.marketCrud = marketCrud;
  }

  /**
   * Fetch live pool TVL, 24h volume, and 30d OHLCV volatility from CoinGecko and compute LP vs hold simulation.
   * Takes ValidatedPoolCheckInput and correlationId. Returns PoolSimulationModel.
   * Raises NotFoundError when no matching Solana pool is indexed.
   */
  async simulatePoolReality(
    inputQuery: ValidatedPoolCheckInput,
    correlationId: string,
  ): Promise<PoolSimulationModel> {
    if (!this.config.featureFlags.feature_solana_live_enrichment) {
      throw new ValidationError({
        operation: "simulate_pool_reality",
        layer: "service",
        correlationId,
        userMessage: "Live pool enrichment is currently disabled by configuration.",
        nextStep: "Enable FEATURE_SOLANA_LIVE_ENRICHMENT or enter pool values directly on the workbench.",
      });
    }

    const poolHistory = await this.marketCrud.getSolanaPoolWithHistory(inputQuery.address, correlationId);
    if (!poolHistory) {
      throw new NotFoundError({
        operation: "simulate_pool_reality",
        layer: "service",
        entityName: "solana_pool",
        entityId: inputQuery.address,
        correlationId,
        userMessage: "We could not find a Solana liquidity pool for that address.",
        nextStep: "Paste a Raydium/Orca pool address or a Solana token mint address with active pools.",
      });
    }

    const historicalVolatilityPct = computeAnnualizedVolatilityPct(poolHistory.dailyCloses);
    const feeTierPct = 0.25;
    const outcome = simulateLpVsHold({
      depositUsd: inputQuery.depositUsd,
      poolTvlUsd: poolHistory.reserveUsd,
      dailyVolumeUsd: poolHistory.volume24hUsd,
      feeTierPct,
      priceMovePct: inputQuery.priceMovePct,
      days: inputQuery.days,
    });

    const plainSummary = outcome.beatsHolding
      ? `In ${poolHistory.poolName}, projected fees (+$${outcome.projectedFeeUsd}) outweigh impermanent loss (${outcome.impermanentLossPct}%) by +$${outcome.lpNetVsHoldUsd} over ${inputQuery.days} days.`
      : `In ${poolHistory.poolName}, a ${inputQuery.priceMovePct}% price move creates ${outcome.impermanentLossPct}% impermanent loss, leaving LP $${Math.abs(outcome.lpNetVsHoldUsd)} behind simply holding.`;

    return {
      poolAddress: poolHistory.poolAddress,
      poolName: poolHistory.poolName,
      baseSymbol: poolHistory.baseSymbol,
      quoteSymbol: poolHistory.quoteSymbol,
      reserveUsd: Number(poolHistory.reserveUsd.toFixed(2)),
      volume24hUsd: Number(poolHistory.volume24hUsd.toFixed(2)),
      feeTierPct,
      estimatedDailyFeeAprPct: outcome.estimatedDailyFeeAprPct,
      historicalVolatilityPct,
      depositUsd: inputQuery.depositUsd,
      horizonDays: inputQuery.days,
      expectedPriceMovePct: inputQuery.priceMovePct,
      impermanentLossPct: outcome.impermanentLossPct,
      projectedFeeUsd: outcome.projectedFeeUsd,
      lpNetVsHoldUsd: outcome.lpNetVsHoldUsd,
      beatsHolding: outcome.beatsHolding,
      plainSummary,
      sourceTier: poolHistory.sourceTier,
      workbenchParams: {
        depositUsd: Math.min(100_000, Math.max(50, Math.round(inputQuery.depositUsd))),
        poolTvlUsd: Math.min(20_000_000, Math.max(10_000, Math.round(poolHistory.reserveUsd))),
        dailyVolumeUsd: Math.min(50_000_000, Math.max(1000, Math.round(poolHistory.volume24hUsd))),
        feeTierPct,
        priceMovePct: Math.min(200, Math.max(-80, Math.round(inputQuery.priceMovePct))),
        days: Math.min(365, Math.max(1, inputQuery.days)),
      },
    };
  }

  /**
   * Fetch live Real World Asset (tokenized stocks/ETFs/commodities) market comparison items.
   * Takes correlationId. Returns list of RwaComparisonItem and source tier.
   */
  async listRwaComparison(correlationId: string): Promise<{
    readonly items: readonly RwaComparisonItem[];
    readonly sourceTier: "pro" | "demo" | "public_fallback";
  }> {
    if (!this.config.featureFlags.feature_rwa_hedging) {
      throw new ValidationError({
        operation: "list_rwa_comparison",
        layer: "service",
        correlationId,
        userMessage: "RWA comparison feeds are turned off in configuration.",
        nextStep: "Enable FEATURE_RWA_HEDGING in your environment configuration.",
      });
    }
    return await this.marketCrud.listRwaMarkets(correlationId);
  }

  /**
   * Fetch live USDC-to-fiat FX rates from CoinGecko /simple/price.
   * Takes correlationId. Returns map of fiat currency code to USD value per unit and sourceTier.
   */
  async getLiveFiatRates(correlationId: string): Promise<{
    readonly usdPerFiatUnit: Readonly<Record<string, number>>;
    readonly sourceTier: "pro" | "demo" | "public_fallback";
  }> {
    if (!this.config.featureFlags.feature_solana_live_enrichment) {
      throw new ValidationError({
        operation: "get_live_fiat_rates",
        layer: "service",
        correlationId,
        userMessage: "Live CoinGecko FX rate lookup is currently paused by configuration.",
        nextStep: "Enable FEATURE_SOLANA_LIVE_ENRICHMENT to load live fiat conversion rates.",
      });
    }
    return await this.marketCrud.getUsdcFiatRates(correlationId);
  }
}
