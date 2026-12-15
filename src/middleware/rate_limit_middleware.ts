/**
 * Fixed-window per-principal / per-IP rate limiter for outbound-calling endpoints.
 * Security control: always active and never gated behind a feature flag.
 */

import { RateLimitExceededError } from "../core/errors.ts";

interface BucketRecord {
  count: number;
  resetAtMs: number;
}

export class FixedWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly clockNow: () => number;
  private readonly buckets = new Map<string, BucketRecord>();

  constructor(windowMs: number, maxRequests: number, clockNow: () => number = () => Date.now()) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
    this.clockNow = clockNow;
  }

  /**
   * Derive a stable client bucket key from authenticated principal or forwarded IP.
   * Takes HTTP Request and optional authenticated principal identifier.
   * Returns scoped key string.
   */
  resolvePrincipalKey(request: Request, principalId?: string): string {
    if (principalId && principalId.trim().length > 0) {
      return `principal:${principalId.trim()}`;
    }
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const realIp = request.headers.get("x-real-ip")?.trim();
    const clientIp = forwarded || realIp || "local-client";
    return `ip:${clientIp}`;
  }

  /**
   * Enforce rate limit for a principal key and throw RateLimitExceededError if exceeded.
   * Takes principalKey, correlationId, and operation name. Returns remaining quota count.
   * Raises RateLimitExceededError when the window budget is exhausted.
   */
  assertAllowed(principalKey: string, correlationId: string, operation: string): number {
    const now = this.clockNow();
    const existing = this.buckets.get(principalKey);

    if (!existing || now >= existing.resetAtMs) {
      if (this.buckets.size > 5000) {
        this.pruneExpired(now);
      }
      this.buckets.set(principalKey, { count: 1, resetAtMs: now + this.windowMs });
      return Math.max(0, this.maxRequests - 1);
    }

    if (existing.count >= this.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
      throw new RateLimitExceededError({
        operation,
        layer: "middleware",
        correlationId,
        userMessage: `Too many requests in a short burst. Wait ${retryAfterSeconds} seconds before trying again.`,
        nextStep: `Pause for ${retryAfterSeconds} seconds and retry your request.`,
      });
    }

    existing.count += 1;
    return Math.max(0, this.maxRequests - existing.count);
  }

  private pruneExpired(nowMs: number): void {
    for (const [bucketKey, bucket] of this.buckets.entries()) {
      if (nowMs >= bucket.resetAtMs) {
        this.buckets.delete(bucketKey);
      }
    }
  }
}
