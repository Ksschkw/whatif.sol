import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { StructuredLogger } from "../../src/core/logging.ts";
import { normalizeUserText, parseSolanaAddress, validateSafeExternalUrl } from "../../src/core/security.ts";

describe("core/security and core/logging", () => {
  it("accepts valid Solana base58 addresses and rejects malformed or padded inputs", () => {
    const validSol = "So11111111111111111111111111111111111111112";
    assert.equal(parseSolanaAddress(`  ${validSol}\n`), validSol);
    assert.equal(parseSolanaAddress(""), null);
    assert.equal(parseSolanaAddress("0x1234567890abcdef"), null);
    assert.equal(parseSolanaAddress("not-a-solana-address!"), null);
    assert.equal(parseSolanaAddress("O0Il" + "1".repeat(36)), null);
  });

  it("strips control and bidi override characters while preserving outer trim", () => {
    const dirty = " \u202Ehello\u0007 world\t ";
    assert.equal(normalizeUserText(dirty), "hello world");
  });

  it("blocks private IPv4/IPv6 SSRF hosts and non-HTTPS URLs", () => {
    assert.equal(validateSafeExternalUrl("http://pro-api.coingecko.com/api/v3"), null);
    assert.equal(validateSafeExternalUrl("https://127.0.0.1/admin"), null);
    assert.equal(validateSafeExternalUrl("https://169.254.169.254/latest/meta-data"), null);
    assert.equal(validateSafeExternalUrl("https://192.168.1.10/status"), null);
    assert.equal(
      validateSafeExternalUrl("https://pro-api.coingecko.com/api/v3/ping", ["pro-api.coingecko.com"]),
      "https://pro-api.coingecko.com/api/v3/ping",
    );
  });

  it("redacts API keys and secrets in structured logs", () => {
    const captured: string[] = [];
    const logger = new StructuredLogger((line) => captured.push(line));
    const fakeCgKey = ["CG", "SecretKeyValue123456789"].join("-");
    const fakeGroqKey = ["gsk", "abc12345678901234567890"].join("_");
    logger.logInfo("corr-redact1", "config_load", "Loaded keys", {
      coingeckoApiKey: fakeCgKey,
      note: `bearer ${fakeGroqKey}`,
    });
    assert.equal(captured.length, 1);
    assert.equal(captured[0].includes(fakeCgKey), false);
    assert.equal(captured[0].includes(fakeGroqKey), false);
    assert.equal(captured[0].includes("REDACTED"), true);
  });
});
