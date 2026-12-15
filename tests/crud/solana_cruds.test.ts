import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { loadConfig } from "../../src/core/config.ts";
import { StructuredLogger } from "../../src/core/logging.ts";
import { OutboundDependencyPolicy } from "../../src/core/resilience.ts";
import { CoinGeckoMarketCrud } from "../../src/crud/coingecko_market_crud.ts";
import { SolanaRpcCrud } from "../../src/crud/solana_rpc_crud.ts";
import { WalletSnapshotCrud } from "../../src/crud/wallet_snapshot_crud.ts";

function makePolicy(name: string): OutboundDependencyPolicy {
  return new OutboundDependencyPolicy(
    {
      dependencyName: name,
      timeoutMs: 2000,
      failureThreshold: 3,
      resetWindowMs: 5000,
      halfOpenProbeLimit: 1,
      maxConcurrent: 4,
      maxRetries: 0,
      baseBackoffMs: 1,
    },
    new StructuredLogger(() => {}),
  );
}

describe("crud layer CoinGecko, Solana RPC, and snapshot persistence", () => {
  it("calls Pro CoinGecko endpoints with x-cg-pro-api-key header when Pro key is set", async () => {
    const seenRequests: Array<{ url: string; headers: Record<string, string> }> = [];
    const mockFetch = async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      seenRequests.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
      if (url.includes("/top_holders")) {
        return new Response(
          JSON.stringify({
            data: { attributes: { holders: [{ rank: 1, percentage: "14.5" }, { rank: 2, percentage: "8.0" }] } },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/pools")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "solana_pool1",
                attributes: {
                  address: "pool1",
                  name: "JUP / USDC",
                  reserve_in_usd: "450000",
                  volume_usd: { h24: "120000" },
                  pool_created_at: "2024-01-01T00:00:00Z",
                  transactions: { h24: { buys: 400, sells: 200 } },
                  price_change_percentage: { h24: "5.4" },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/info")) {
        return new Response(
          JSON.stringify({
            data: {
              attributes: {
                name: "Jupiter",
                symbol: "JUP",
                gt_score: 92,
                holders: { distribution_percentage: { top_10: "31.2" } },
              },
            },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          data: {
            attributes: {
              name: "Jupiter",
              symbol: "JUP",
              price_usd: "1.12",
              market_cap_usd: "1500000000",
              fdv_usd: "10000000000",
              total_reserve_in_usd: "450000",
              volume_usd: { h24: "120000" },
            },
          },
        }),
        { status: 200 },
      );
    };

    const config = loadConfig({ COINGECKO_API_KEY: "test-pro-key-fixture", COINGECKO_API_TIER: "pro" });
    const crud = new CoinGeckoMarketCrud(config, makePolicy("cg_pro"), mockFetch);
    const token = await crud.getSolanaTokenBundle("JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", "corr-c1");

    assert.ok(token !== null);
    assert.equal(token.sourceTier, "pro");
    assert.equal(token.top1HolderPct, 14.5);
    assert.equal(token.top10DistributionPct, 22.5);
    assert.ok(seenRequests.some((req) => req.url.startsWith("https://pro-api.coingecko.com/api/v3/onchain/")));
    assert.ok(seenRequests.every((req) => req.headers["x-cg-pro-api-key"] === "test-pro-key-fixture"));
  });

  it("falls back to public GeckoTerminal when COINGECKO_API_KEY is absent", async () => {
    const seenUrls: string[] = [];
    const mockFetch = async (input: string | URL | Request) => {
      const url = String(input);
      seenUrls.push(url);
      return new Response(
        JSON.stringify({
          data: {
            attributes: {
              name: "Wrapped SOL",
              symbol: "SOL",
              price_usd: "160.5",
              total_reserve_in_usd: "50000000",
              volume_usd: { h24: "20000000" },
            },
          },
        }),
        { status: 200 },
      );
    };

    const config = loadConfig({});
    const crud = new CoinGeckoMarketCrud(config, makePolicy("cg_fallback"), mockFetch);
    const token = await crud.getSolanaTokenBundle("So11111111111111111111111111111111111111112", "corr-c2");

    assert.ok(token !== null);
    assert.equal(token.sourceTier, "public_fallback");
    assert.equal(token.symbol, "SOL");
    assert.ok(seenUrls.some((url) => url.startsWith("https://api.geckoterminal.com/api/v2/networks/solana/")));
  });

  it("reads Solana mint authority, freeze authority, and holder concentration from JSON-RPC", async () => {
    const mockRpcFetch = async (_input: string | URL | Request, init?: RequestInit) => {
      const parsedBody = JSON.parse(String(init?.body)) as { method: string };
      if (parsedBody.method === "getAccountInfo") {
        return new Response(
          JSON.stringify({
            result: {
              value: {
                data: {
                  parsed: {
                    info: {
                      mintAuthority: null,
                      freezeAuthority: "FreezeWallet1111111111111111111111111111111",
                      supply: "1000000000",
                      decimals: 6,
                    },
                  },
                },
              },
            },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          result: {
            value: [{ uiAmount: 400 }, { uiAmount: 200 }],
          },
        }),
        { status: 200 },
      );
    };

    const config = loadConfig({ SOLANA_RPC_URL: "https://api.mainnet-beta.solana.com" });
    const rpcCrud = new SolanaRpcCrud(config, makePolicy("sol_rpc"), mockRpcFetch);
    const authority = await rpcCrud.getTokenAuthorityAndHolders(
      "So11111111111111111111111111111111111111112",
      "corr-c3",
    );

    assert.equal(authority.mintAuthorityRevoked, true);
    assert.equal(authority.freezeAuthorityRevoked, false);
    assert.equal(authority.top1HolderPct, 40);
    assert.equal(authority.top10HoldersPct, 60);
  });

  it("writes wallet safety attestations idempotently to local storage", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pb-snap-"));
    try {
      const crud = new WalletSnapshotCrud(dir);
      const record = {
        id: "snap-idemp-1",
        walletAddress: "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin",
        tokenAddress: "So11111111111111111111111111111111111111112",
        safetyGrade: "safe",
        correlationId: "corr-c4",
        createdAtIso: "2026-12-15T00:00:00Z",
      };
      await crud.createAttestation(record);
      await crud.createAttestation(record);
      const rows = await crud.listByWallet(record.walletAddress, 10);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].id, "snap-idemp-1");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("searches Solana DEX pools by ticker via Pro endpoint and falls back to GeckoTerminal", async () => {
    const requestedUrls: string[] = [];
    const proFetch = async (input: string | URL | Request) => {
      requestedUrls.push(String(input));
      return new Response(
        JSON.stringify({
          data: [
            {
              attributes: {
                address: "pool-bonk-1",
                name: "BONK / SOL",
                base_token_price_usd: "0.000031",
                reserve_in_usd: "4200000",
                volume_usd: { h24: "980000" },
              },
              relationships: {
                base_token: { data: { id: "solana_DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" } },
                dex: { data: { id: "raydium" } },
              },
            },
            {
              attributes: {
                address: "pool-bonk-2",
                name: "BONK / USDC",
                base_token_price_usd: "0.000031",
                reserve_in_usd: "1200000",
                volume_usd: { h24: "300000" },
              },
              relationships: {
                base_token: { data: { id: "solana_DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" } },
                dex: { data: { id: "orca" } },
              },
            },
          ],
          included: [
            {
              id: "solana_DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
              attributes: {
                address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
                symbol: "BONK",
                name: "Bonk",
              },
            },
          ],
        }),
        { status: 200 },
      );
    };

    const proCrud = new CoinGeckoMarketCrud(
      loadConfig({ COINGECKO_API_KEY: "test-pro-key-fixture", COINGECKO_API_TIER: "pro" }),
      makePolicy("cg_search_pro"),
      proFetch,
    );
    const proHits = await proCrud.searchSolanaPools("bonk", "corr-c5");
    assert.equal(proHits.sourceTier, "pro");
    assert.equal(proHits.hits.length, 1);
    assert.equal(proHits.hits[0].symbol, "BONK");
    assert.equal(proHits.hits[0].tokenAddress, "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");
    assert.ok(requestedUrls[0].includes("/onchain/search/pools?query=bonk&network=solana"));

    let fallbackUrl = "";
    const publicFetch = async (input: string | URL | Request) => {
      fallbackUrl = String(input);
      return proFetch(input);
    };
    const publicCrud = new CoinGeckoMarketCrud(
      loadConfig({}),
      makePolicy("cg_search_pub"),
      publicFetch,
    );
    const fallbackHits = await publicCrud.searchSolanaPools("bonk", "corr-c6");
    assert.equal(fallbackHits.sourceTier, "public_fallback");
    assert.ok(fallbackUrl.startsWith("https://api.geckoterminal.com/api/v2/search/pools?query=bonk&network=solana"));
  });

  it("computes USD-per-fiat-unit rates from CoinGecko USDC /simple/price", async () => {
    const fxFetch = async () =>
      new Response(
        JSON.stringify({
          "usd-coin": {
            usd: 1.0,
            eur: 0.92,
            gbp: 0.79,
            cad: 1.38,
            aud: 1.54,
            myr: 4.45,
            ngn: 1600,
            php: 58.2,
          },
        }),
        { status: 200 },
      );

    const fxCrud = new CoinGeckoMarketCrud(
      loadConfig({}),
      makePolicy("cg_fx"),
      fxFetch,
    );
    const rates = await fxCrud.getUsdcFiatRates("corr-c7");
    assert.equal(rates.sourceTier, "public_fallback");
    assert.ok(Math.abs((rates.usdPerFiatUnit.EUR ?? 0) - 1.086957) < 0.00001);
    assert.ok(Math.abs((rates.usdPerFiatUnit.NGN ?? 0) - 0.000625) < 0.00001);
    assert.ok(Math.abs((rates.usdPerFiatUnit.GBP ?? 0) - 1.265823) < 0.00001);
  });
});
