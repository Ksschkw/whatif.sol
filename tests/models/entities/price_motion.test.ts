import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computePriceMotion,
  describePriceMotion,
  firstDifference,
  smoothSeries,
} from "../../../src/models/entities/price_motion_model.ts";
import { evaluateTokenSafety } from "../../../src/models/entities/token_safety_model.ts";

/** Build hourly closes from a function of the hour index. */
function closesFrom(hourCount: number, priceAt: (hourIndex: number) => number): number[] {
  return Array.from({ length: hourCount }, (_unused, hourIndex) => priceAt(hourIndex));
}

describe("price speed and acceleration (first and second derivative)", () => {
  it("first difference of a straight line is its slope", () => {
    assert.deepEqual(firstDifference([1, 3, 5, 7], 1), [2, 2, 2]);
    assert.deepEqual(firstDifference([0, 4, 8], 2), [2, 2]);
    assert.equal(smoothSeries([]).length, 0);
  });

  it("returns null when there are too few candles", () => {
    assert.equal(computePriceMotion([1, 1.01, 1.02]), null);
    assert.equal(computePriceMotion([]), null);
  });

  it("reads a drop that is speeding up as falling, and falling faster", () => {
    const closes = closesFrom(30, (hourIndex) => 100 * Math.exp(-0.0004 * hourIndex * hourIndex * hourIndex / 10));
    const motion = computePriceMotion(closes, 1);
    assert.ok(motion);
    assert.equal(motion.trend, "falling");
    assert.equal(motion.pace, "speeding_up");
    assert.equal(motion.plainLabel, "falling, and falling faster");
    assert.ok(motion.velocityPctPerHour < 0);
    assert.ok(motion.accelerationPctPerHour2 < 0);
    assert.equal(motion.fallingFaster, true);
  });

  it("reads a climb that is losing steam as rising, but slowing down", () => {
    const closes = closesFrom(30, (hourIndex) => 100 * (2 - Math.exp(-0.08 * hourIndex)));
    const motion = computePriceMotion(closes, 1);
    assert.ok(motion);
    assert.equal(motion.trend, "rising");
    assert.equal(motion.pace, "slowing_down");
    assert.equal(motion.fallingFaster, false);
  });

  it("reads a flat price as moving sideways and ignores bad candles", () => {
    const closes = [...closesFrom(20, () => 2.5), Number.NaN, -1, 0];
    const motion = computePriceMotion(closes, 1);
    assert.ok(motion);
    assert.equal(motion.trend, "flat");
    assert.equal(motion.plainLabel, "moving sideways");
    assert.equal(motion.sampleCount, 20);
  });

  it("names a change of direction", () => {
    assert.equal(describePriceMotion("rising", "turning"), "turning up after a dip");
    assert.equal(describePriceMotion("falling", "turning"), "turning down after a climb");
    const closes = closesFrom(30, (hourIndex) => 100 * (1 + 0.002 * (hourIndex - 24) * (hourIndex - 24)));
    const motion = computePriceMotion(closes.slice(0, 30), 1);
    assert.ok(motion);
    assert.equal(motion.trend, "rising");
  });

  it("adds a caution flag to the pre-swap verdict only for a fast, speeding-up drop", () => {
    const baseInput = {
      symbol: "OK",
      buyTradeUsd: 250,
      totalReserveUsd: 900_000,
      estimatedSlippagePct: 0.1,
      mintAuthorityRevoked: true,
      freezeAuthorityRevoked: true,
      top10HoldersPct: 10,
      poolAgeHours: 2000,
      sellPressurePct: 50,
    };
    assert.equal(evaluateTokenSafety(baseInput).safetyGrade, "safe");

    const falling = evaluateTokenSafety({
      ...baseInput,
      priceMotion: { plainLabel: "falling, and falling faster", plainSentence: "Over the last 47 hours the price is falling, and falling faster (about 1.20% an hour).", fallingFaster: true },
    });
    assert.equal(falling.safetyGrade, "caution");
    assert.match(falling.plainSummary, /Price right now: falling, and falling faster\./);

    const slowing = evaluateTokenSafety({
      ...baseInput,
      priceMotion: { plainLabel: "rising, but slowing down", plainSentence: "Over the last 47 hours the price is rising, but slowing down (about 0.10% an hour).", fallingFaster: false },
    });
    assert.equal(slowing.safetyGrade, "safe");
    assert.ok(slowing.findings.some((line) => line.includes("rising, but slowing down")));
  });
});
