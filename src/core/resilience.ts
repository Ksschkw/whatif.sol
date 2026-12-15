/**
 * Outbound resilience primitives: explicit timeout, circuit breaker, bulkhead,
 * bounded retry with jitter, and typed fallback reporting.
 * Instantiated once per outbound dependency inside core/container.
 */

import { OutboundUnavailableError } from "./errors.ts";
import type { StructuredLogger } from "./logging.ts";

export type BreakerState = "closed" | "open" | "half_open";

export interface OutboundPolicyOptions {
  readonly dependencyName: string;
  readonly timeoutMs: number;
  readonly failureThreshold: number;
  readonly resetWindowMs: number;
  readonly halfOpenProbeLimit: number;
  readonly maxConcurrent: number;
  readonly maxRetries: number;
  readonly baseBackoffMs: number;
}

export interface ResilienceMetrics {
  readonly dependencyName: string;
  state: BreakerState;
  consecutiveFailures: number;
  halfOpenSuccesses: number;
  inFlightCount: number;
  stateTransitions: number;
  fallbackActivations: number;
  rejectedByBreaker: number;
  rejectedByBulkhead: number;
}

export type OutboundResult<T> =
  | {
      readonly ok: true;
      readonly origin: "primary" | "fallback";
      readonly payload: T;
      readonly fallbackReason?: string;
    }
  | {
      readonly ok: false;
      readonly error: OutboundUnavailableError;
    };

export interface ExecutionRequest<T> {
  readonly correlationId: string;
  readonly operation: string;
  readonly idempotent: boolean;
  readonly executePrimary: (abortSignal: AbortSignal) => Promise<T>;
  readonly executeFallback?: (reason: string, abortSignal: AbortSignal) => Promise<T>;
}

export class OutboundDependencyPolicy {
  private readonly options: OutboundPolicyOptions;
  private readonly logger: StructuredLogger;
  private readonly clockNow: () => number;
  private state: BreakerState = "closed";
  private consecutiveFailures = 0;
  private openedAtMs = 0;
  private halfOpenProbesInFlight = 0;
  private halfOpenSuccesses = 0;
  private inFlightCount = 0;
  private stateTransitions = 0;
  private fallbackActivations = 0;
  private rejectedByBreaker = 0;
  private rejectedByBulkhead = 0;

  constructor(
    options: OutboundPolicyOptions,
    logger: StructuredLogger,
    clockNow: () => number = () => Date.now(),
  ) {
    this.options = options;
    this.logger = logger;
    this.clockNow = clockNow;
  }

  /**
   * Read current metrics and circuit breaker state for observability and tests.
   * Returns a shallow copy of ResilienceMetrics.
   */
  snapshotMetrics(): ResilienceMetrics {
    return {
      dependencyName: this.options.dependencyName,
      state: this.state,
      consecutiveFailures: this.consecutiveFailures,
      halfOpenSuccesses: this.halfOpenSuccesses,
      inFlightCount: this.inFlightCount,
      stateTransitions: this.stateTransitions,
      fallbackActivations: this.fallbackActivations,
      rejectedByBreaker: this.rejectedByBreaker,
      rejectedByBulkhead: this.rejectedByBulkhead,
    };
  }

  private transitionState(nextState: BreakerState, correlationId: string, operation: string, reason: string): void {
    if (this.state === nextState) return;
    const previousState = this.state;
    this.state = nextState;
    this.stateTransitions += 1;
    this.logger.logWarn(correlationId, operation, "Circuit breaker state changed", {
      dependencyName: this.options.dependencyName,
      previousState,
      nextState,
      reason,
      stateTransitions: this.stateTransitions,
    });
  }

  private canAdmitPrimary(correlationId: string, operation: string): boolean {
    if (this.state === "closed") return true;
    const now = this.clockNow();
    if (this.state === "open") {
      if (now - this.openedAtMs >= this.options.resetWindowMs) {
        this.halfOpenProbesInFlight = 0;
        this.halfOpenSuccesses = 0;
        this.transitionState("half_open", correlationId, operation, "reset window elapsed");
      } else {
        this.rejectedByBreaker += 1;
        return false;
      }
    }
    if (this.state === "half_open") {
      if (this.halfOpenProbesInFlight >= this.options.halfOpenProbeLimit) {
        this.rejectedByBreaker += 1;
        return false;
      }
      this.halfOpenProbesInFlight += 1;
      return true;
    }
    return false;
  }

  private recordPrimarySuccess(correlationId: string, operation: string): void {
    if (this.state === "half_open") {
      this.halfOpenProbesInFlight = Math.max(0, this.halfOpenProbesInFlight - 1);
      this.halfOpenSuccesses += 1;
      if (this.halfOpenSuccesses >= this.options.halfOpenProbeLimit) {
        this.consecutiveFailures = 0;
        this.halfOpenSuccesses = 0;
        this.transitionState("closed", correlationId, operation, "half-open probes succeeded");
      }
      return;
    }
    this.consecutiveFailures = 0;
  }

  private recordPrimaryFailure(correlationId: string, operation: string, reason: string): void {
    if (this.state === "half_open") {
      this.halfOpenProbesInFlight = Math.max(0, this.halfOpenProbesInFlight - 1);
      this.openedAtMs = this.clockNow();
      this.transitionState("open", correlationId, operation, `half-open probe failed: ${reason}`);
      return;
    }
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.options.failureThreshold) {
      this.openedAtMs = this.clockNow();
      this.transitionState("open", correlationId, operation, `failure threshold reached: ${reason}`);
    }
  }

  private async runWithTimeout<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("outbound timeout")), this.options.timeoutMs);
    try {
      return await fn(controller.signal);
    } finally {
      clearTimeout(timer);
    }
  }

  private async sleepWithJitter(attemptIndex: number): Promise<void> {
    const exponential = this.options.baseBackoffMs * Math.pow(2, attemptIndex);
    const jitter = Math.floor(Math.random() * Math.max(15, this.options.baseBackoffMs));
    await new Promise((resolve) => setTimeout(resolve, exponential + jitter));
  }

  /**
   * Execute an outbound dependency call protected by bulkhead, circuit breaker, timeout,
   * bounded retry with jitter (for idempotent calls), and explicit typed fallback.
   * Never returns silent null; returns OutboundResult<T>.
   */
  async execute<T>(request: ExecutionRequest<T>): Promise<OutboundResult<T>> {
    const { correlationId, operation } = request;

    if (this.inFlightCount >= this.options.maxConcurrent) {
      this.rejectedByBulkhead += 1;
      const reason = `bulkhead concurrency limit (${this.options.maxConcurrent}) reached for ${this.options.dependencyName}`;
      return this.tryFallbackOrFail(request, reason);
    }

    if (!this.canAdmitPrimary(correlationId, operation)) {
      const reason = `circuit breaker open for ${this.options.dependencyName}`;
      return this.tryFallbackOrFail(request, reason);
    }

    this.inFlightCount += 1;
    try {
      const maxAttempts = request.idempotent ? Math.max(1, this.options.maxRetries + 1) : 1;
      let lastError: unknown;

      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
          const payload = await this.runWithTimeout(request.executePrimary);
          this.recordPrimarySuccess(correlationId, operation);
          return { ok: true, origin: "primary", payload };
        } catch (caught) {
          lastError = caught;
          if (attempt + 1 < maxAttempts) {
            await this.sleepWithJitter(attempt);
          }
        }
      }

      const failureMessage = lastError instanceof Error ? lastError.message : String(lastError);
      this.recordPrimaryFailure(correlationId, operation, failureMessage);
      return await this.tryFallbackOrFail(request, failureMessage, lastError);
    } finally {
      this.inFlightCount = Math.max(0, this.inFlightCount - 1);
    }
  }

  private async tryFallbackOrFail<T>(
    request: ExecutionRequest<T>,
    reason: string,
    cause?: unknown,
  ): Promise<OutboundResult<T>> {
    const { correlationId, operation, executeFallback } = request;
    if (executeFallback) {
      this.fallbackActivations += 1;
      this.logger.logWarn(correlationId, operation, "Outbound fallback activated", {
        dependencyName: this.options.dependencyName,
        reason,
        fallbackActivations: this.fallbackActivations,
      });
      try {
        const fallbackPayload = await this.runWithTimeout((signal) => executeFallback(reason, signal));
        return {
          ok: true,
          origin: "fallback",
          payload: fallbackPayload,
          fallbackReason: reason,
        };
      } catch (fallbackError) {
        const fallbackMessage = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
        return {
          ok: false,
          error: new OutboundUnavailableError({
            operation,
            layer: "resilience",
            entityName: this.options.dependencyName,
            correlationId,
            userMessage: `${this.options.dependencyName} is temporarily unavailable right now.`,
            nextStep: "Wait a few seconds and try again.",
            cause: new Error(`primary=${reason}; fallback=${fallbackMessage}`),
          }),
        };
      }
    }

    return {
      ok: false,
      error: new OutboundUnavailableError({
        operation,
        layer: "resilience",
        entityName: this.options.dependencyName,
        correlationId,
        userMessage: `${this.options.dependencyName} is temporarily unavailable right now.`,
        nextStep: "Wait a few seconds and try again.",
        cause: cause ?? new Error(reason),
      }),
    };
  }
}
