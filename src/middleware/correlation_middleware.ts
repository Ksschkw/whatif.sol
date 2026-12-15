/**
 * Correlation ID generation and extraction at the HTTP transport boundary.
 */

import { randomUUID } from "node:crypto";

export const CORRELATION_HEADER = "x-correlation-id";
const SAFE_CORRELATION_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * Extract a valid incoming correlation ID or generate a fresh UUID v4.
 * Takes HTTP Headers. Returns a safe correlation ID string.
 */
export function resolveCorrelationId(headers: Headers): string {
  const incoming = headers.get(CORRELATION_HEADER)?.trim() ?? "";
  if (SAFE_CORRELATION_PATTERN.test(incoming)) {
    return incoming;
  }
  return randomUUID();
}
