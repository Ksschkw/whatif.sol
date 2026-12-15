import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { StructuredLogger } from "../../src/core/logging.ts";
import { OutboundDependencyPolicy } from "../../src/core/resilience.ts";

describe("core/resilience OutboundDependencyPolicy", () => {
  it("opens breaker after failureThreshold and recovers through half_open after resetWindowMs", async () => {
    let nowMs = 1000;
    const logs: string[] = [];
    const logger = new StructuredLogger((line) => logs.push(line));
    const policy = new OutboundDependencyPolicy(
      {
        dependencyName: "coingecko_test",
        timeoutMs: 250,
        failureThreshold: 2,
        resetWindowMs: 5000,
        halfOpenProbeLimit: 1,
        maxConcurrent: 4,
        maxRetries: 0,
        baseBackoffMs: 1,
      },
      logger,
      () => nowMs,
    );

    const failCall = async () => {
      throw new Error("upstream 503");
    };

    const first = await policy.execute({
      correlationId: "corr-11111111",
      operation: "test_fetch",
      idempotent: false,
      executePrimary: failCall,
    });
    assert.equal(first.ok, false);
    assert.equal(policy.snapshotMetrics().state, "closed");

    const second = await policy.execute({
      correlationId: "corr-11111111",
      operation: "test_fetch",
      idempotent: false,
      executePrimary: failCall,
    });
    assert.equal(second.ok, false);
    assert.equal(policy.snapshotMetrics().state, "open");

    let primaryAttemptedWhileOpen = false;
    const third = await policy.execute({
      correlationId: "corr-11111111",
      operation: "test_fetch",
      idempotent: false,
      executePrimary: async () => {
        primaryAttemptedWhileOpen = true;
        return { price: 100 };
      },
      executeFallback: async () => ({ price: 99 }),
    });
    assert.equal(primaryAttemptedWhileOpen, false);
    assert.equal(third.ok, true);
    if (third.ok) {
      assert.equal(third.origin, "fallback");
      assert.deepEqual(third.payload, { price: 99 });
    }
    assert.equal(policy.snapshotMetrics().rejectedByBreaker, 1);
    assert.equal(policy.snapshotMetrics().fallbackActivations, 1);

    nowMs += 5500;
    const fourth = await policy.execute({
      correlationId: "corr-11111111",
      operation: "test_fetch",
      idempotent: false,
      executePrimary: async () => ({ price: 101 }),
    });
    assert.equal(fourth.ok, true);
    if (fourth.ok) {
      assert.equal(fourth.origin, "primary");
    }
    assert.equal(policy.snapshotMetrics().state, "closed");
    assert.ok(logs.some((line) => line.includes("Circuit breaker state changed")));
  });

  it("enforces timeout on hung outbound calls", async () => {
    const logger = new StructuredLogger(() => {});
    const policy = new OutboundDependencyPolicy(
      {
        dependencyName: "slow_api",
        timeoutMs: 40,
        failureThreshold: 3,
        resetWindowMs: 5000,
        halfOpenProbeLimit: 1,
        maxConcurrent: 2,
        maxRetries: 0,
        baseBackoffMs: 1,
      },
      logger,
    );

    const outcome = await policy.execute({
      correlationId: "corr-timeout",
      operation: "slow_call",
      idempotent: false,
      executePrimary: (signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(new Error("aborted on timeout")));
        }),
    });

    assert.equal(outcome.ok, false);
    if (!outcome.ok) {
      assert.equal(outcome.error.httpStatus, 503);
    }
  });
});
