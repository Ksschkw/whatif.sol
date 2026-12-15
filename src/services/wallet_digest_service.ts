/**
 * Business logic for plain-English Solana weekly wallet digests and crash stress tests.
 * Never imports another service, router, or database driver.
 */

import type { AppConfig } from "../core/config.ts";
import { ValidationError } from "../core/errors.ts";
import {
  isStableSymbol,
  summarizeWalletHoldings,
  type WalletDigest,
  type WalletHolding,
} from "../models/entities/wallet_digest_model.ts";
import type { CoinGeckoMarketCrud } from "../crud/coingecko_market_crud.ts";
import type { SolanaRpcCrud } from "../crud/solana_rpc_crud.ts";
import type { ValidatedWalletDigestInput } from "../schemas/wallet_digest_schema.ts";

const KNOWN_SOLANA_SYMBOLS: Readonly<Record<string, { readonly symbol: string; readonly name: string }>> = {
  So11111111111111111111111111111111111111112: { symbol: "SOL", name: "Solana" },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: "USDC", name: "USD Coin" },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: "USDT", name: "Tether USD" },
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo": { symbol: "PYUSD", name: "PayPal USD" },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { symbol: "JUP", name: "Jupiter" },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { symbol: "BONK", name: "Bonk" },
};

export class WalletDigestService {
  private readonly config: AppConfig;
  private readonly marketCrud: CoinGeckoMarketCrud;
  private readonly rpcCrud: SolanaRpcCrud;

  constructor(config: AppConfig, marketCrud: CoinGeckoMarketCrud, rpcCrud: SolanaRpcCrud) {
    this.config = config;
    this.marketCrud = marketCrud;
    this.rpcCrud = rpcCrud;
  }

  /**
   * Build a plain-English wallet digest combining CoinGecko wallet balances/PnL (when Pro tier)
   * with direct Solana RPC SPL balances and CoinGecko USD spot pricing.
   * Takes ValidatedWalletDigestInput and correlationId. Returns WalletDigest.
   */
  async buildWalletDigest(
    inputQuery: ValidatedWalletDigestInput,
    correlationId: string,
  ): Promise<WalletDigest> {
    if (!this.config.featureFlags.feature_solana_live_enrichment) {
      throw new ValidationError({
        operation: "build_wallet_digest",
        layer: "service",
        correlationId,
        userMessage: "Live Solana wallet enrichment is currently turned off.",
        nextStep: "Enable FEATURE_SOLANA_LIVE_ENRICHMENT or enter portfolio percentages manually.",
      });
    }

    const [cgWallet, rpcBalances] = await Promise.all([
      this.marketCrud.getSolanaWalletBalancesAndPnl(inputQuery.wallet, correlationId),
      this.rpcCrud.getWalletTokenBalances(inputQuery.wallet, correlationId),
    ]);

    let holdings: WalletHolding[] = [];
    let sourceTier = cgWallet.sourceTier;

    if (cgWallet.balances.length > 0) {
      holdings = cgWallet.balances.map((item) => ({
        mintAddress: item.mintAddress,
        symbol: item.symbol,
        name: item.name,
        balance: item.balance,
        priceUsd: item.priceUsd,
        valueUsd: item.valueUsd,
        priceChange24hPct: null,
        isStablecoin: isStableSymbol(item.symbol),
      }));
    } else {
      const mints = rpcBalances.tokenAccounts.map((acc) => acc.mintAddress);
      const priceMap = await this.marketCrud.getSolanaTokenPricesUsd(mints, correlationId);
      const solPrice = priceMap.solana?.usd ?? null;
      const solChange = priceMap.solana?.change24hPct ?? null;

      if (rpcBalances.solBalance > 0) {
        holdings.push({
          mintAddress: "So11111111111111111111111111111111111111112",
          symbol: "SOL",
          name: "Solana",
          balance: rpcBalances.solBalance,
          priceUsd: solPrice,
          valueUsd: solPrice !== null ? Number((rpcBalances.solBalance * solPrice).toFixed(2)) : null,
          priceChange24hPct: solChange,
          isStablecoin: false,
        });
      }

      for (const acc of rpcBalances.tokenAccounts) {
        const knownMeta = KNOWN_SOLANA_SYMBOLS[acc.mintAddress];
        const quote = priceMap[acc.mintAddress];
        const symbol = knownMeta?.symbol ?? `${acc.mintAddress.slice(0, 4)}..${acc.mintAddress.slice(-3)}`;
        const name = knownMeta?.name ?? "SPL Token";
        const resolvedPrice = quote?.usd ?? (isStableSymbol(symbol) ? 1 : null);
        const valueUsd = resolvedPrice !== null ? Number((acc.uiAmount * resolvedPrice).toFixed(2)) : null;

        holdings.push({
          mintAddress: acc.mintAddress,
          symbol,
          name,
          balance: Number(acc.uiAmount.toFixed(4)),
          priceUsd: resolvedPrice,
          valueUsd,
          priceChange24hPct: quote?.change24hPct ?? null,
          isStablecoin: isStableSymbol(symbol),
        });
      }

      holdings.sort((left, right) => (right.valueUsd ?? 0) - (left.valueUsd ?? 0));
      sourceTier = this.config.coingeckoTier;
    }

    const summary = summarizeWalletHoldings(
      holdings,
      cgWallet.realizedPnlUsd,
      cgWallet.unrealizedPnlUsd,
    );

    const portfolioUsd = Math.max(100, Math.round(summary.totalValueUsd));
    return {
      walletAddress: inputQuery.wallet,
      totalValueUsd: summary.totalValueUsd,
      stableSharePct: summary.stableSharePct,
      solSharePct: summary.solSharePct,
      longTailSharePct: summary.longTailSharePct,
      realizedPnlUsd: cgWallet.realizedPnlUsd,
      unrealizedPnlUsd: cgWallet.unrealizedPnlUsd,
      holdingsCount: holdings.length,
      topHoldings: holdings.slice(0, 10),
      plainEnglishNotes: summary.plainEnglishNotes,
      sourceTier,
      fetchedAtIso: new Date().toISOString(),
      workbenchParams: {
        portfolioUsd: Math.min(1_000_000, portfolioUsd),
        stablePct: Math.round(summary.stableSharePct),
        solPct: Math.round(summary.solSharePct),
        altPct: Math.round(summary.longTailSharePct),
        solShockPct: -35,
        targetFloorUsd: Math.max(50, Math.round(portfolioUsd * 0.75)),
      },
    };
  }
}
