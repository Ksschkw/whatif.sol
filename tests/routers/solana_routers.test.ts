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
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
