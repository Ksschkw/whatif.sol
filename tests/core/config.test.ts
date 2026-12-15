import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { loadConfig } from "../../src/core/config.ts";
import { resolveSnapshotStorage } from "../../src/core/database.ts";

describe("core/config loadConfig", () => {
  it("selects Pro API tier and endpoint when COINGECKO_API_KEY is present and tier is pro", () => {
    const loaded = loadConfig({
      COINGECKO_API_KEY: "test-pro-key-1234",
      COINGECKO_API_TIER: "pro",
      FEATURE_SOLANA_BLINKS: "false",
    });
    assert.equal(loaded.coingeckoTier, "pro");
    assert.equal(loaded.coingeckoBaseUrl, "https://pro-api.coingecko.com/api/v3");
    assert.equal(loaded.coingeckoApiKey, "test-pro-key-1234");
    assert.equal(loaded.featureFlags.feature_solana_blinks, false);
  });

  it("selects Demo API endpoint when COINGECKO_API_TIER is demo with a key", () => {
    const loaded = loadConfig({
      COINGECKO_API_KEY: "test-demo-key-1234",
      COINGECKO_API_TIER: "demo",
    });
    assert.equal(loaded.coingeckoTier, "demo");
    assert.equal(loaded.coingeckoBaseUrl, "https://api.coingecko.com/api/v3");
  });

  it("treats a key with no tier as the free Demo key", () => {
    const loaded = loadConfig({ COINGECKO_API_KEY: "test-demo-key-5678" });
    assert.equal(loaded.coingeckoTier, "demo");
    assert.equal(loaded.coingeckoBaseUrl, "https://api.coingecko.com/api/v3");
  });

  it("falls back to public_fallback when COINGECKO_API_KEY is empty", () => {
    const loaded = loadConfig({
      COINGECKO_API_KEY: "   ",
      COINGECKO_API_TIER: "pro",
    });
    assert.equal(loaded.coingeckoTier, "public_fallback");
    assert.equal(loaded.coingeckoBaseUrl, "https://api.coingecko.com/api/v3");
  });

  it("documents every declared feature flag with date added and removal condition", () => {
    const loaded = loadConfig({});
    assert.equal(loaded.flagDefinitions.length, 3);
    for (const flagDef of loaded.flagDefinitions) {
      assert.match(flagDef.name, /^FEATURE_[A-Z0-9_]+$/);
      assert.match(flagDef.addedOn, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(flagDef.removalCondition.length > 10);
    }
  });

  it("uses tmp storage path on Vercel serverless when DATABASE_URL is absent", () => {
    const serverlessCfg = loadConfig({ VERCEL: "1" });
    assert.equal(serverlessCfg.isServerless, true);
    const localCfg = loadConfig({});
    assert.equal(localCfg.isServerless, false);

    const serverlessPaths = resolveSnapshotStorage(undefined, true);
    assert.ok(serverlessPaths.dataDirectory.startsWith(os.tmpdir()));
    const localPaths = resolveSnapshotStorage(undefined, false);
    assert.equal(localPaths.dataDirectory, path.join(process.cwd(), ".data"));
  });
});
