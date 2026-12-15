import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ValidationError } from "../../src/core/errors.ts";
import { parseBlinkGetQuery, parseBlinkPostInput } from "../../src/schemas/blink_action_schema.ts";
import { parsePoolCheckInput } from "../../src/schemas/pool_simulation_schema.ts";
import { parseTokenCheckInput, parseTokenSearchInput } from "../../src/schemas/token_safety_schema.ts";
import { parseWalletDigestInput } from "../../src/schemas/wallet_digest_schema.ts";

const SOL_MINT = "So11111111111111111111111111111111111111112";
const WALLET_ADDR = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";

describe("schemas strict boundary validation", () => {
  it("parses trimmed Solana token address and comma-formatted USD swap amount", () => {
    const parsed = parseTokenCheckInput({ address: `  ${SOL_MINT}\n`, buyUsd: "1,500" }, "corr-s1");
    assert.equal(parsed.address, SOL_MINT);
    assert.equal(parsed.buyUsd, 1500);
  });

  it("rejects unknown query keys, empty address, and out-of-range trade sizes", () => {
    assert.throws(
      () => parseTokenCheckInput({ address: SOL_MINT, injected: "1" }, "corr-s2"),
      (err: unknown) => err instanceof ValidationError,
    );
    assert.throws(
      () => parseTokenCheckInput({ address: "   " }, "corr-s3"),
      (err: unknown) => err instanceof ValidationError && Boolean(err.fieldErrors?.address),
    );
    assert.throws(
      () => parseTokenCheckInput({ address: SOL_MINT, buyUsd: -10 }, "corr-s4"),
      (err: unknown) => err instanceof ValidationError && Boolean(err.fieldErrors?.buyUsd),
    );
  });

  it("validates pool simulation bounds and rejects days above 365", () => {
    const okPool = parsePoolCheckInput(
      { address: SOL_MINT, depositUsd: "2500", days: "30", priceMovePct: "-35" },
      "corr-s5",
    );
    assert.equal(okPool.depositUsd, 2500);
    assert.equal(okPool.days, 30);
    assert.equal(okPool.priceMovePct, -35);

    assert.throws(
      () => parsePoolCheckInput({ address: SOL_MINT, days: "999" }, "corr-s6"),
      (err: unknown) => err instanceof ValidationError,
    );
  });

  it("validates wallet digest input and Blink POST account body", () => {
    const walletInput = parseWalletDigestInput({ wallet: WALLET_ADDR }, "corr-s7");
    assert.equal(walletInput.wallet, WALLET_ADDR);

    const blinkGet = parseBlinkGetQuery({ token: SOL_MINT, amount: "250" }, "corr-s8");
    assert.equal(blinkGet.buyUsd, 250);

    const blinkPost = parseBlinkPostInput({ token: SOL_MINT }, { account: WALLET_ADDR }, "corr-s9");
    assert.equal(blinkPost.account, WALLET_ADDR);

    assert.throws(
      () => parseBlinkPostInput({ token: SOL_MINT }, { account: WALLET_ADDR, admin: true }, "corr-s10"),
      (err: unknown) => err instanceof ValidationError,
    );
  });

  it("validates plain-English token search queries and rejects 1-char or extra keys", () => {
    const validSearch = parseTokenSearchInput({ query: "  bonk\t" }, "corr-s11");
    assert.equal(validSearch.query, "bonk");

    assert.throws(
      () => parseTokenSearchInput({ query: "a" }, "corr-s12"),
      (err: unknown) => err instanceof ValidationError && Boolean(err.fieldErrors?.query),
    );

    assert.throws(
      () => parseTokenSearchInput({ query: "jupiter", injected: "bad" }, "corr-s13"),
      (err: unknown) => err instanceof ValidationError,
    );
  });
});
