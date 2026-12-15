import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { buildAppContainer } from "../../src/core/container.ts";

describe("routers end-to-end HTTP contracts", () => {
  it("returns 200 with security headers and correlation ID for valid token check and Blink GET", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pb-router-"));
    try {
      const mockFetch = async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("solana.com")) {
          const body = JSON.parse(String(init?.body)) as { method: string };
          if (body.method === "getAccountInfo") {
            return new Response(
              JSON.stringify({
                result: {
                  value: {
                    data: {
                      parsed: {
                        info: {
                          mintAuthority: null,
                          freezeAuthority: null,
                          supply: "1000000000000",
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
          if (body.method === "getTokenLargestAccounts") {
            return new Response(JSON.stringify({ result: { value: [{ uiAmount: 50000 }] } }), { status: 200 });
          }
          return new Response(
            JSON.stringify({ result: { value: { blockhash: "11111111111111111111111111111111" } } }),
            { status: 200 },
          );
        }

        if (url.includes("/onchain/search/pools")) {
          return new Response(
            JSON.stringify({
              data: [
                {
                  attributes: {
                    address: "pool1",
                    name: "SOL / USDC",
                    base_token_price_usd: "155",
                    reserve_in_usd: "800000",
                    volume_usd: { h24: "400000" },
                  },
                  relationships: {
                    base_token: { data: { id: "solana_So11111111111111111111111111111111111111112" } },
                    dex: { data: { id: "raydium" } },
                  },
                },
              ],
              included: [
                {
                  id: "solana_So11111111111111111111111111111111111111112",
                  attributes: {
                    address: "So11111111111111111111111111111111111111112",
                    symbol: "SOL",
                    name: "Wrapped SOL",
                  },
                },
              ],
            }),
            { status: 200 },
          );
        }

        if (url.includes("/simple/price")) {
          return new Response(
            JSON.stringify({
              "usd-coin": { usd: 1, eur: 0.92, gbp: 0.79, cad: 1.38, aud: 1.54, myr: 4.45, ngn: 1600, php: 58.2 },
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
                    name: "SOL / USDC",
                    reserve_in_usd: "800000",
                    volume_usd: { h24: "400000" },
                    transactions: { h24: { buys: 200, sells: 100 } },
                  },
                },
              ],
            }),
            { status: 200 },
          );
        }

        return new Response(
          JSON.stringify({
            data: {
              attributes: {
                name: "Wrapped SOL",
                symbol: "SOL",
                price_usd: "155",
                total_reserve_in_usd: "800000",
                volume_usd: { h24: "400000" },
              },
            },
          }),
          { status: 200 },
        );
      };

      const container = buildAppContainer({
        env: { COINGECKO_API_KEY: "test-router-key-fixture", COINGECKO_API_TIER: "pro" },
        fetchFn: mockFetch,
        snapshotBaseDir: tmpDir,
      });

      const tokenResp = await container.tokenSafetyRouter.getTokenCheck(
        new Request(
          "https://whatif.sol/api/solana/token-check?address=So11111111111111111111111111111111111111112&buyUsd=250",
          { headers: { "x-correlation-id": "corr-router-1" } },
        ),
      );
      assert.equal(tokenResp.status, 200);
      assert.equal(tokenResp.headers.get("x-correlation-id"), "corr-router-1");
      assert.equal(tokenResp.headers.get("x-content-type-options"), "nosniff");
      const tokenBody = (await tokenResp.json()) as { assessment: { safetyGrade: string; symbol: string } };
      assert.equal(tokenBody.assessment.symbol, "SOL");
      assert.equal(tokenBody.assessment.safetyGrade, "safe");

      const blinkGetResp = await container.blinkActionRouter.getBlink(
        new Request("https://whatif.sol/api/actions/token-check?token=So11111111111111111111111111111111111111112"),
      );
      assert.equal(blinkGetResp.status, 200);
      assert.equal(blinkGetResp.headers.get("access-control-allow-origin"), "*");
      assert.equal(blinkGetResp.headers.get("x-action-version"), "2.2");

      const badResp = await container.tokenSafetyRouter.getTokenCheck(
        new Request("https://whatif.sol/api/solana/token-check?address=notvalid"),
      );
      assert.equal(badResp.status, 400);

      const searchOk = await container.tokenSafetyRouter.getTokenSearch(
        new Request("https://whatif.sol/api/solana/token-search?query=sol", {
          headers: { "x-correlation-id": "corr-router-2" },
        }),
      );
      assert.equal(searchOk.status, 200);
      const searchBody = (await searchOk.json()) as { hits: Array<{ symbol: string }> };
      assert.equal(searchBody.hits[0].symbol, "SOL");

      const searchBad = await container.tokenSafetyRouter.getTokenSearch(
        new Request("https://whatif.sol/api/solana/token-search?query=s"),
      );
      assert.equal(searchBad.status, 400);

      const fxOk = await container.poolSimulationRouter.getFiatRates(
        new Request("https://whatif.sol/api/solana/fiat-rates", {
          headers: { "x-correlation-id": "corr-router-3" },
        }),
      );
      assert.equal(fxOk.status, 200);
      const fxBody = (await fxOk.json()) as { usdPerFiatUnit: Record<string, number> };
      assert.ok((fxBody.usdPerFiatUnit.EUR ?? 0) > 1);
      assert.ok((fxBody.usdPerFiatUnit.NGN ?? 0) > 0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
