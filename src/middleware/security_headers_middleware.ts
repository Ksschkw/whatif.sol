/**
 * Security headers applied to all HTTP JSON responses, plus optional Solana Actions CORS headers.
 */

import { CORRELATION_HEADER } from "./correlation_middleware.ts";

export interface HeaderOptions {
  readonly correlationId: string;
  readonly allowActionsCors?: boolean;
}

/**
 * Build standard security headers for API responses.
 * Takes correlationId and optional allowActionsCors flag for Solana Actions / Blinks routes.
 * Returns a plain header record.
 */
export function buildSecurityHeaders(options: HeaderOptions): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    [CORRELATION_HEADER]: options.correlationId,
  };

  if (options.allowActionsCors) {
    headers["Access-Control-Allow-Origin"] = "*";
    headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS";
    headers["Access-Control-Allow-Headers"] =
      "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Blockchain-Ids, X-Action-Version";
    headers["X-Action-Version"] = "2.2";
    headers["X-Blockchain-Ids"] = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
  }

  return headers;
}
