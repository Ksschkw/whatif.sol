/**
 * Price speed and acceleration from recent candles, in plain words.
 *
 * Velocity is the first derivative of price over time (dP/dt) and acceleration is the second
 * derivative (d2P/dt2). On real candles both are estimated with finite differences of a smoothed
 * log price, so the numbers read as "percent per hour" and "percent per hour, per hour".
 * Pure math: no I/O and no project imports.
 */

export type PriceTrend = "rising" | "falling" | "flat";
export type PricePace = "speeding_up" | "slowing_down" | "steady" | "turning";

export interface PriceMotion {
  readonly sampleCount: number;
  readonly stepHours: number;
  readonly windowHours: number;
  readonly velocityPctPerHour: number;
  readonly accelerationPctPerHour2: number;
  readonly trend: PriceTrend;
  readonly pace: PricePace;
  readonly plainLabel: string;
  readonly plainSentence: string;
  readonly fallingFaster: boolean;
}

/** Below this speed (percent per hour) the price counts as moving sideways. */
const FLAT_PCT_PER_HOUR = 0.05;
/** A drop at least this fast (percent per hour) that is also speeding up raises a caution flag. */
const FAST_DROP_PCT_PER_HOUR = 0.3;
/** How many recent steps are averaged for "speed now" and for "speed just before". */
const AVERAGE_STEPS = 3;
/** EMA span used to smooth the log price before differencing. */
const SMOOTH_SPAN = 4;

/**
 * Exponentially smooth a series. Takes values and span. Returns a series of the same length.
 */
export function smoothSeries(values: readonly number[], span: number = SMOOTH_SPAN): number[] {
  if (values.length === 0) return [];
  const alpha = 2 / (Math.max(1, span) + 1);
  const smoothed: number[] = [values[0]];
  for (let index = 1; index < values.length; index += 1) {
    smoothed.push(alpha * values[index] + (1 - alpha) * smoothed[index - 1]);
  }
  return smoothed;
}

/**
 * First finite difference of a series divided by the step: an estimate of dy/dt.
 * Takes values and stepHours. Returns a series one shorter than the input.
 */
export function firstDifference(values: readonly number[], stepHours: number): number[] {
  const step = stepHours > 0 ? stepHours : 1;
  const slopes: number[] = [];
  for (let index = 1; index < values.length; index += 1) {
    slopes.push((values[index] - values[index - 1]) / step);
  }
  return slopes;
}

function meanOf(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, entry) => sum + entry, 0) / values.length;
}

function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/**
 * Describe trend and pace in a few everyday words.
 * Takes trend and pace. Returns a short label such as "falling, and falling faster".
 */
export function describePriceMotion(trend: PriceTrend, pace: PricePace): string {
  if (trend === "flat") return "moving sideways";
  if (trend === "rising") {
    if (pace === "speeding_up") return "rising, and rising faster";
    if (pace === "slowing_down") return "rising, but slowing down";
    if (pace === "turning") return "turning up after a dip";
    return "rising at a steady pace";
  }
  if (pace === "speeding_up") return "falling, and falling faster";
  if (pace === "slowing_down") return "falling, but the drop is slowing";
  if (pace === "turning") return "turning down after a climb";
  return "falling at a steady pace";
}

/**
 * Estimate price speed (first derivative) and acceleration (second derivative) from closes.
 * Closes must be oldest first and evenly spaced by stepHours.
 * Takes closes and stepHours. Returns PriceMotion, or null when there are fewer than 8 usable closes.
 */
export function computePriceMotion(closes: readonly number[], stepHours = 1): PriceMotion | null {
  const usable = closes.filter((closeValue) => Number.isFinite(closeValue) && closeValue > 0);
  if (usable.length < 2 * AVERAGE_STEPS + 2) return null;
  const step = Number.isFinite(stepHours) && stepHours > 0 ? stepHours : 1;

  // Log price in percent: a difference of 1 is about a 1% move.
  const logPct = usable.map((closeValue) => Math.log(closeValue) * 100);
  const smoothed = smoothSeries(logPct);
  const velocities = firstDifference(smoothed, step);

  const recent = velocities.slice(-AVERAGE_STEPS);
  const earlier = velocities.slice(-2 * AVERAGE_STEPS, -AVERAGE_STEPS);
  const velocityNow = meanOf(recent);
  const velocityBefore = meanOf(earlier);
  const acceleration = (velocityNow - velocityBefore) / (AVERAGE_STEPS * step);

  const trend: PriceTrend =
    Math.abs(velocityNow) < FLAT_PCT_PER_HOUR ? "flat" : velocityNow > 0 ? "rising" : "falling";

  let pace: PricePace = "steady";
  const flippedDirection =
    Math.abs(velocityBefore) >= FLAT_PCT_PER_HOUR && Math.sign(velocityBefore) !== Math.sign(velocityNow);
  if (trend !== "flat" && flippedDirection) {
    pace = "turning";
  } else if (trend !== "flat") {
    const tolerance = 0.02 + 0.1 * Math.abs(velocityBefore);
    const speedChange = Math.abs(velocityNow) - Math.abs(velocityBefore);
    if (speedChange > tolerance) pace = "speeding_up";
    else if (speedChange < -tolerance) pace = "slowing_down";
  }

  const windowHours = roundTo((usable.length - 1) * step, 1);
  const plainLabel = describePriceMotion(trend, pace);
  const speedText =
    trend === "flat"
      ? "less than 0.05% an hour either way"
      : `about ${Math.abs(velocityNow).toFixed(2)}% an hour`;
  const plainSentence = `Over the last ${windowHours} hours the price is ${plainLabel} (${speedText}).`;

  return {
    sampleCount: usable.length,
    stepHours: step,
    windowHours,
    velocityPctPerHour: roundTo(velocityNow, 3),
    accelerationPctPerHour2: roundTo(acceleration, 4),
    trend,
    pace,
    plainLabel,
    plainSentence,
    fallingFaster: trend === "falling" && pace === "speeding_up" && velocityNow <= -FAST_DROP_PCT_PER_HOUR,
  };
}
