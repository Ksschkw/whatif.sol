import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeAnnualizedVolatilityPct,
  computeImpermanentLossFraction,
  simulateLpVsHold,
} from "../../../src/models/entities/pool_simulation_model.ts";
import {
  computeSellPressurePct,
  estimateAmmSlippagePct,
  evaluateTokenSafety,
} from "../../../src/models/entities/token_safety_model.ts";
import { isStableSymbol, summarizeWalletHoldings } from "../../../src/models/entities/wallet_digest_model.ts";

describe("models/entities deterministic financial math", () => {
  it("computes constant-product slippage that scales monotonically with trade size", () => {
    const smallImpact = estimateAmmSlippagePct(100, 100_000);
    const largeImpact = estimateAmmSlippagePct(10_000, 100_000);
    assert.ok(smallImpact > 0 && smallImpact < 0.25);
    assert.ok(largeImpact > 16 && largeImpact < 17);
    assert.equal(estimateAmmSlippagePct(500, 0), 100);
  });

  it("flags danger when freeze authority is active or liquidity is below 10k", () => {
    const verdict = evaluateTokenSafety({
      symbol: "RUG",
      buyTradeUsd: 500,
      totalReserveUsd: 4000,
      estimatedSlippagePct: 20,
      mintAuthorityRevoked: false,
      freezeAuthorityRevoked: false,
      top10HoldersPct: 72,
      poolAgeHours: 3,
      sellPressurePct: 80,
    });
    assert.equal(verdict.safetyGrade, "danger");
    assert.ok(verdict.findings.some((line) => line.includes("Freeze authority is still active")));
    assert.ok(verdict.findings.some((line) => line.includes("Top 10 wallets hold 72.0%")));
  });

  it("computes exact 50/50 impermanent loss of ~5.72% on a 2x or 0.5x price move", () => {
    const ilDouble = computeImpermanentLossFraction(2);
    assert.ok(Math.abs(ilDouble - -0.057191) < 0.0001);
    const sim = simulateLpVsHold({
      depositUsd: 1000,
      poolTvlUsd: 100_000,
      dailyVolumeUsd: 200_000,
      feeTierPct: 0.25,
      priceMovePct: -35,
      days: 30,
    });
    assert.equal(sim.projectedFeeUsd, 150);
    assert.equal(sim.beatsHolding, true);
  });

  it("computes annualized volatility above zero for varying closes", () => {
    const vol = computeAnnualizedVolatilityPct([100, 105, 98, 107, 102, 111]);
    assert.ok(vol > 20);
  });

  it("summarizes wallet allocation buckets accurately into stable, SOL, and long-tail shares", () => {
    assert.equal(isStableSymbol("USDC"), true);
    assert.equal(isStableSymbol("BONK"), false);
    const digest = summarizeWalletHoldings(
      [
        {
          mintAddress: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
          symbol: "USDC",
          name: "USD Coin",
          balance: 500,
          priceUsd: 1,
          valueUsd: 500,
          priceChange24hPct: 0,
          isStablecoin: true,
        },
        {
          mintAddress: "So11111111111111111111111111111111111111112",
          symbol: "SOL",
          name: "Solana",
          balance: 2,
          priceUsd: 150,
          valueUsd: 300,
          priceChange24hPct: -4,
          isStablecoin: false,
        },
        {
          mintAddress: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
          symbol: "JUP",
          name: "Jupiter",
          balance: 200,
          priceUsd: 1,
          valueUsd: 200,
          priceChange24hPct: 2,
          isStablecoin: false,
        },
      ],
      120,
      -40,
    );
    assert.equal(digest.totalValueUsd, 1000);
    assert.equal(digest.stableSharePct, 50);
    assert.equal(digest.solSharePct, 30);
    assert.equal(digest.longTailSharePct, 20);
    assert.equal(computeSellPressurePct(25, 75), 75);
  });
});
