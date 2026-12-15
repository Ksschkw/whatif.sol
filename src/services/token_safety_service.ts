/**
 * Business logic for pre-swap Solana token safety checks.
 * Combines CoinGecko market/holder data with direct Solana RPC authority checks.
 * Never imports another service, router, or database driver.
 */

import type { AppConfig } from "../core/config.ts";
import { NotFoundError, ValidationError } from "../core/errors.ts";
import { computePriceMotion, type PriceMotion } from "../models/entities/price_motion_model.ts";
import {
  computeSellPressurePct,
  estimateAmmSlippagePct,
  evaluateTokenSafety,
  type PoolSnapshot,
  type TokenSafetyAssessment,
} from "../models/entities/token_safety_model.ts";
import type { CoinGeckoMarketCrud, CoinGeckoSearchPoolHit } from "../crud/coingecko_market_crud.ts";
import type { SolanaRpcCrud } from "../crud/solana_rpc_crud.ts";
import type { ValidatedTokenCheckInput, ValidatedTokenSearchInput } from "../schemas/token_safety_schema.ts";

export class TokenSafetyService {
  private readonly config: AppConfig;
  private readonly marketCrud: CoinGeckoMarketCrud;
  private readonly rpcCrud: SolanaRpcCrud;

  constructor(config: AppConfig, marketCrud: CoinGeckoMarketCrud, rpcCrud: SolanaRpcCrud) {
    this.config = config;
    this.marketCrud = marketCrud;
    this.rpcCrud = rpcCrud;
  }

  /**
   * Run a pre-swap safety and slippage assessment for a Solana token mint.
   * Takes ValidatedTokenCheckInput and correlationId. Returns TokenSafetyAssessment.
   * Raises ValidationError when live enrichment is disabled, or NotFoundError if token is absent.
   */
  async assessTokenSafety(
    inputQuery: ValidatedTokenCheckInput,
    correlationId: string,
  ): Promise<TokenSafetyAssessment> {
    if (!this.config.featureFlags.feature_solana_live_enrichment) {
      throw new ValidationError({
        operation: "assess_token_safety",
        layer: "service",
        correlationId,
        userMessage: "Live Solana token enrichment is currently paused by system configuration.",
        nextStep: "Use the manual dials on the workbench or enable FEATURE_SOLANA_LIVE_ENRICHMENT.",
      });
    }

    const [marketRecord, rpcSnapshot] = await Promise.all([
      this.marketCrud.getSolanaTokenBundle(inputQuery.address, correlationId),
      this.rpcCrud.getTokenAuthorityAndHolders(inputQuery.address, correlationId),
    ]);

    if (!marketRecord && rpcSnapshot.supplyUi === null) {
      throw new NotFoundError({
        operation: "assess_token_safety",
        layer: "service",
        entityName: "solana_token",
        entityId: inputQuery.address,
        correlationId,
        userMessage: "We could not find liquidity pools or an active SPL mint for that Solana address.",
        nextStep: "Verify the mint address on Solscan or try a known token such as SOL or JUP.",
      });
    }

    const leadPool = marketRecord?.topPools[0] ?? null;
    const poolAgeHours =
      leadPool?.poolCreatedAtIso
        ? Math.max(0, Number(((Date.now() - Date.parse(leadPool.poolCreatedAtIso)) / 3_600_000).toFixed(1)))
        : null;

    const totalReserveUsd = marketRecord?.totalReserveUsd ?? leadPool?.reserveUsd ?? 0;
    const effectivePoolReserve = leadPool && leadPool.reserveUsd > 0 ? leadPool.reserveUsd : totalReserveUsd;
    const estimatedSlippagePct = estimateAmmSlippagePct(inputQuery.buyUsd, effectivePoolReserve);
    const sellPressurePct = leadPool ? computeSellPressurePct(leadPool.buys24h, leadPool.sells24h) : 50;
    // SOL is the network's own coin: its wrapped-SOL holder list is mostly pools and programs, so a
    // "top 10 holders" share says nothing about a creator dumping it. Leave it unknown instead of alarming.
    const isNativeSol = inputQuery.address === "So11111111111111111111111111111111111111112";
    const top10HoldersPct = isNativeSol ? null : (marketRecord?.top10DistributionPct ?? rpcSnapshot.top10HoldersPct);
    const top1HolderPct = isNativeSol ? null : (marketRecord?.top1HolderPct ?? rpcSnapshot.top1HolderPct);
    const symbol = marketRecord?.symbol ?? "SPL";

    const topPool: PoolSnapshot | null = leadPool
      ? {
          poolAddress: leadPool.poolAddress,
          dexName: leadPool.dexName,
          pairLabel: leadPool.pairLabel,
          baseSymbol: leadPool.baseSymbol,
          quoteSymbol: leadPool.quoteSymbol,
          reserveUsd: leadPool.reserveUsd,
          volume24hUsd: leadPool.volume24hUsd,
          poolCreatedAtIso: leadPool.poolCreatedAtIso,
          poolAgeHours,
          buys24h: leadPool.buys24h,
          sells24h: leadPool.sells24h,
          priceChange24hPct: leadPool.priceChange24hPct,
          feeRatePct: 0.25,
        }
      : null;

    const priceMotion = leadPool ? await this.readPriceMotion(leadPool.poolAddress, correlationId) : null;

    const verdict = evaluateTokenSafety({
      symbol,
      buyTradeUsd: inputQuery.buyUsd,
      totalReserveUsd,
      estimatedSlippagePct,
      mintAuthorityRevoked: rpcSnapshot.mintAuthorityRevoked,
      freezeAuthorityRevoked: rpcSnapshot.freezeAuthorityRevoked,
      top10HoldersPct,
      poolAgeHours,
      sellPressurePct,
      priceMotion,
    });

    return {
      address: inputQuery.address,
      symbol,
      name: marketRecord?.name ?? "Solana SPL Token",
      priceUsd: marketRecord?.priceUsd ?? 0,
      marketCapUsd: marketRecord?.marketCapUsd ?? null,
      fdvUsd: marketRecord?.fdvUsd ?? null,
      totalReserveUsd: Number(totalReserveUsd.toFixed(2)),
      volume24hUsd: Number((marketRecord?.volume24hUsd ?? 0).toFixed(2)),
      mintAuthorityRevoked: rpcSnapshot.mintAuthorityRevoked,
      freezeAuthorityRevoked: rpcSnapshot.freezeAuthorityRevoked,
      top10HoldersPct,
      top1HolderPct,
      gtScore: marketRecord?.gtScore ?? null,
      buyTradeUsd: inputQuery.buyUsd,
      estimatedSlippagePct,
      sellPressurePct,
      poolAgeHours,
      safetyGrade: verdict.safetyGrade,
      plainSummary: verdict.plainSummary,
      findings: verdict.findings,
      priceMotion: priceMotion
        ? {
            velocityPctPerHour: priceMotion.velocityPctPerHour,
            accelerationPctPerHour2: priceMotion.accelerationPctPerHour2,
            trend: priceMotion.trend,
            pace: priceMotion.pace,
            plainLabel: priceMotion.plainLabel,
            plainSentence: priceMotion.plainSentence,
            windowHours: priceMotion.windowHours,
            fallingFaster: priceMotion.fallingFaster,
          }
        : null,
      topPool,
      sourceTier: marketRecord?.sourceTier ?? "public_fallback",
      fetchedAtIso: new Date().toISOString(),
      workbenchParams: {
        tradeUsd: Math.min(50_000, Math.max(10, Math.round(inputQuery.buyUsd))),
        liquidityUsd: Math.min(2_000_000, Math.max(1000, Math.round(effectivePoolReserve))),
        top10Pct: Math.min(100, Math.max(1, Math.round(top10HoldersPct ?? 25))),
        sellPressurePct: Math.min(100, Math.max(0, Math.round(sellPressurePct))),
        poolAgeDays: Math.min(365, Math.max(0.1, Number(((poolAgeHours ?? 720) / 24).toFixed(1)))),
        mintRevoked: rpcSnapshot.mintAuthorityRevoked ?? true,
        freezeRevoked: rpcSnapshot.freezeAuthorityRevoked ?? true,
      },
    };
  }

  /**
   * Price speed and acceleration for the lead pool from hourly candles.
   * Best effort: a missing or failing candle feed never blocks the safety check.
   * Takes poolAddress and correlationId. Returns PriceMotion or null.
   */
  private async readPriceMotion(poolAddress: string, correlationId: string): Promise<PriceMotion | null> {
    try {
      const hourlyCloses = await this.marketCrud.getSolanaPoolHourlyCloses(poolAddress, correlationId);
      return computePriceMotion(hourlyCloses, 1);
    } catch {
      return null;
    }
  }

  /**
   * Search Solana tokens and pools by plain-English name, ticker, or contract address.
   * Takes ValidatedTokenSearchInput and correlationId. Returns search hits and source tier.
   */
  async searchSolanaTokens(
    inputQuery: ValidatedTokenSearchInput,
    correlationId: string,
  ): Promise<{ readonly hits: readonly CoinGeckoSearchPoolHit[]; readonly sourceTier: string }> {
    if (!this.config.featureFlags.feature_solana_live_enrichment) {
      throw new ValidationError({
        operation: "search_solana_tokens",
        layer: "service",
        correlationId,
        userMessage: "Live Solana token search is currently paused by system configuration.",
        nextStep: "Enable FEATURE_SOLANA_LIVE_ENRICHMENT or paste a token address directly.",
      });
    }
    return await this.marketCrud.searchSolanaPools(inputQuery.query, correlationId);
  }

  /**
   * List Solana tokens to browse: trending now, or busiest by 24h volume.
   * Takes the list kind and correlationId. Returns hits and source tier.
   */
  async browseSolanaTokens(
    kind: "trending" | "top",
    correlationId: string,
  ): Promise<{ readonly hits: readonly CoinGeckoSearchPoolHit[]; readonly sourceTier: string }> {
    if (!this.config.featureFlags.feature_solana_live_enrichment) {
      throw new ValidationError({
        operation: "browse_solana_tokens",
        layer: "service",
        correlationId,
        userMessage: "Live Solana token lists are currently paused by system configuration.",
        nextStep: "Type a token name or paste a token address instead.",
      });
    }
    return await this.marketCrud.browseSolanaPools(kind, correlationId);
  }
}
