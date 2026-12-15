import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { loadConfig } from "../../src/core/config.ts";
import { NotFoundError } from "../../src/core/errors.ts";
import { StructuredLogger } from "../../src/core/logging.ts";
import { AuditTrail } from "../../src/core/security.ts";
import type { CoinGeckoMarketCrud } from "../../src/crud/coingecko_market_crud.ts";
import type { SolanaRpcCrud } from "../../src/crud/solana_rpc_crud.ts";
import { WalletSnapshotCrud } from "../../src/crud/wallet_snapshot_crud.ts";
import { BlinkActionService } from "../../src/services/blink_action_service.ts";
import { PoolSimulationService } from "../../src/services/pool_simulation_service.ts";
import { TokenSafetyService } from "../../src/services/token_safety_service.ts";
import { WalletDigestService } from "../../src/services/wallet_digest_service.ts";

describe("services layer orchestration and invariants", () => {
  it("TokenSafetyService flags danger when RPC shows active freeze authority and throws NotFoundError when absent", async () => {
    const config = loadConfig({});
    const marketStub = {
      getSolanaTokenBundle: async (address: string) =>
        address.startsWith("Missing")
          ? null
          : {
              address,
              name: "Test Coin",
              symbol: "TEST",
              priceUsd: 0.02,
              marketCapUsd: 200_000,
              fdvUsd: 200_000,
              totalReserveUsd: 8000,
              volume24hUsd: 25000,
              gtScore: 41,
              top10DistributionPct: 68,
              top1HolderPct: 24,
              topPools: [
                {
                  poolAddress: "Pool1111111111111111111111111111111111111111",
                  dexName: "raydium",
                  pairLabel: "TEST / SOL",
                  baseSymbol: "TEST",
                  quoteSymbol: "SOL",
                  reserveUsd: 8000,
                  volume24hUsd: 25000,
                  poolCreatedAtIso: new Date(Date.now() - 3 * 3_600_000).toISOString(),
                  buys24h: 10,
                  sells24h: 30,
                  priceChange24hPct: -40,
                },
              ],
              sourceTier: "public_fallback" as const,
            },
    } as unknown as CoinGeckoMarketCrud;

    const rpcStub = {
      getTokenAuthorityAndHolders: async (address: string) =>
        address.startsWith("Missing")
          ? {
              mintAuthorityRevoked: null,
              freezeAuthorityRevoked: null,
              supplyUi: null,
              top10HoldersPct: null,
              top1HolderPct: null,
            }
          : {
              mintAuthorityRevoked: true,
              freezeAuthorityRevoked: false,
              supplyUi: 1_000_000,
              top10HoldersPct: 68,
              top1HolderPct: 24,
            },
    } as unknown as SolanaRpcCrud;

    const service = new TokenSafetyService(config, marketStub, rpcStub);
    const result = await service.assessTokenSafety(
      { address: "So11111111111111111111111111111111111111112", buyUsd: 500 },
      "corr-svc-1",
    );
    assert.equal(result.safetyGrade, "danger");
    assert.equal(result.workbenchParams.freezeRevoked, false);
    assert.equal(result.sellPressurePct, 75);

    await assert.rejects(
      () => service.assessTokenSafety({ address: "Missing111111111111111111111111111111111111", buyUsd: 100 }, "corr-svc-2"),
      (err: unknown) => err instanceof NotFoundError,
    );
  });

  it("PoolSimulationService calculates LP net vs hold using live 30d OHLCV volatility", async () => {
    const config = loadConfig({});
    const marketStub = {
      getSolanaPoolWithHistory: async () => ({
        poolAddress: "PoolAddr111111111111111111111111111111111111",
        poolName: "SOL / USDC",
        baseSymbol: "SOL",
        quoteSymbol: "USDC",
        reserveUsd: 1_000_000,
        volume24hUsd: 2_000_000,
        dailyCloses: [140, 148, 139, 155, 160],
        sourceTier: "pro" as const,
      }),
    } as unknown as CoinGeckoMarketCrud;

    const service = new PoolSimulationService(config, marketStub);
    const sim = await service.simulatePoolReality(
      {
        address: "So11111111111111111111111111111111111111112",
        depositUsd: 1000,
        days: 30,
        priceMovePct: -35,
      },
      "corr-svc-3",
    );
    assert.equal(sim.projectedFeeUsd, 150);
    assert.equal(sim.beatsHolding, true);
    assert.ok(sim.historicalVolatilityPct > 10);
  });

  it("WalletDigestService merges RPC balances with CoinGecko spot prices when Pro PnL is unavailable", async () => {
    const config = loadConfig({});
    const marketStub = {
      getSolanaWalletBalancesAndPnl: async () => ({
        balances: [],
        realizedPnlUsd: null,
        unrealizedPnlUsd: null,
        sourceTier: "public_fallback" as const,
      }),
      getSolanaTokenPricesUsd: async () => ({
        solana: { usd: 150, change24hPct: 3.2 },
        EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { usd: 1, change24hPct: 0 },
      }),
    } as unknown as CoinGeckoMarketCrud;

    const rpcStub = {
      getWalletTokenBalances: async () => ({
        solBalance: 4,
        tokenAccounts: [
          {
            mintAddress: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
            uiAmount: 400,
            decimals: 6,
          },
        ],
      }),
    } as unknown as SolanaRpcCrud;

    const service = new WalletDigestService(config, marketStub, rpcStub);
    const digest = await service.buildWalletDigest(
      { wallet: "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin" },
      "corr-svc-4",
    );
    assert.equal(digest.totalValueUsd, 1000);
    assert.equal(digest.solSharePct, 60);
    assert.equal(digest.stableSharePct, 40);
  });

  it("BlinkActionService constructs valid base64 unsigned Solana transaction and records snapshot", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pb-blink-"));
    try {
      const config = loadConfig({});
      const marketStub = {
        getSolanaTokenBundle: async (address: string) => ({
          address,
          name: "Jupiter",
          symbol: "JUP",
          priceUsd: 1,
          marketCapUsd: 1e9,
          fdvUsd: 1e10,
          totalReserveUsd: 500_000,
          volume24hUsd: 250_000,
          gtScore: 90,
          top10DistributionPct: 22,
          top1HolderPct: 8,
          topPools: [],
          sourceTier: "pro" as const,
        }),
      } as unknown as CoinGeckoMarketCrud;

      const rpcStub = {
        getTokenAuthorityAndHolders: async () => ({
          mintAuthorityRevoked: true,
          freezeAuthorityRevoked: true,
          supplyUi: 1_000_000,
          top10HoldersPct: 22,
          top1HolderPct: 8,
        }),
        getLatestBlockhash: async () => "11111111111111111111111111111111",
      } as unknown as SolanaRpcCrud;

      const snapCrud = new WalletSnapshotCrud(dir);
      const service = new BlinkActionService(
        config,
        marketStub,
        rpcStub,
        snapCrud,
        new AuditTrail(new StructuredLogger(() => {})),
      );
      const txPayload = await service.createSafetyReceiptTransaction(
        {
          tokenAddress: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
          buyUsd: 250,
          account: "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin",
        },
        "corr-svc-5",
      );

      assert.equal(txPayload.type, "transaction");
      const rawBytes = Buffer.from(txPayload.transaction, "base64");
      assert.equal(rawBytes[0], 1);
      assert.ok(rawBytes.length > 140);
      const saved = await snapCrud.listByWallet("9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin", 5);
      assert.equal(saved.length, 1);
      assert.equal(saved[0].safetyGrade, "safe");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("TokenSafetyService searches tokens and PoolSimulationService loads live CoinGecko FX", async () => {
    const config = loadConfig({});
    const marketStub = {
      searchSolanaPools: async (queryText: string) => ({
        hits: [
          {
            tokenAddress: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
            poolAddress: "pool-jup-1",
            symbol: queryText.toUpperCase(),
            name: "Jupiter",
            pairLabel: "JUP / USDC",
            dexName: "orca",
            priceUsd: 1.08,
            reserveUsd: 5_200_000,
            volume24hUsd: 2_100_000,
          },
        ],
        sourceTier: "public_fallback" as const,
      }),
      getUsdcFiatRates: async () => ({
        usdPerFiatUnit: { EUR: 1.086957, NGN: 0.000625 },
        sourceTier: "pro" as const,
      }),
    } as unknown as CoinGeckoMarketCrud;

    const rpcStub = {} as unknown as SolanaRpcCrud;
    const tokenService = new TokenSafetyService(config, marketStub, rpcStub);
    const searchRes = await tokenService.searchSolanaTokens({ query: "jup" }, "corr-svc-6");
    assert.equal(searchRes.hits.length, 1);
    assert.equal(searchRes.hits[0].symbol, "JUP");

    const poolService = new PoolSimulationService(config, marketStub);
    const fxRes = await poolService.getLiveFiatRates("corr-svc-7");
    assert.equal(fxRes.sourceTier, "pro");
    assert.equal(fxRes.usdPerFiatUnit.NGN, 0.000625);

    const disabledConfig = loadConfig({ FEATURE_SOLANA_LIVE_ENRICHMENT: "false" });
    const pausedTokenService = new TokenSafetyService(disabledConfig, marketStub, rpcStub);
    await assert.rejects(
      () => pausedTokenService.searchSolanaTokens({ query: "jup" }, "corr-svc-8"),
      (err: unknown) => err instanceof Error && err.message.includes("paused"),
    );
  });
});
