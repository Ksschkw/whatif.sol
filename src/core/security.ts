/**
 * Security validation, SSRF protection, address normalization, and audit logging.
 * Security checks fail closed and never depend on feature flags.
 */

import type { StructuredLogger } from "./logging.ts";

const SOLANA_BASE58_ADDRESS_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const PRIVATE_HOST_PATTERNS: readonly RegExp[] = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^::1$/,
  /^\[::1\]$/,
  /^fc[0-9a-f]{2}:/i,
  /^fd[0-9a-f]{2}:/i,
];

export interface AuditEvent {
  readonly principal: string;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly outcome: "allowed" | "denied" | "succeeded" | "failed";
  readonly correlationId: string;
  readonly recordedAt: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Normalize outer whitespace and strip invisible control/bidirectional override characters.
 * Takes raw user string. Returns sanitized string.
 */
export function normalizeUserText(rawInput: string): string {
  return rawInput
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim();
}

/**
 * Validate and normalize a Solana base58 public key or token mint address.
 * Takes raw address string. Returns trimmed address when valid, or null when invalid.
 */
export function parseSolanaAddress(rawAddress: string): string | null {
  const cleaned = normalizeUserText(rawAddress);
  if (!SOLANA_BASE58_ADDRESS_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

/**
 * Validate an outbound URL against HTTPS allowlist and private-network SSRF rules.
 * Takes candidate URL string and optional allowed host list.
 * Returns normalized URL string when valid, or null when unsafe.
 */
export function validateSafeExternalUrl(
  candidateUrl: string,
  allowedHosts?: readonly string[],
): string | null {
  let parsed: URL;
  try {
    parsed = new URL(candidateUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_HOST_PATTERNS.some((pattern) => pattern.test(host))) {
    return null;
  }
  if (allowedHosts && allowedHosts.length > 0 && !allowedHosts.includes(host)) {
    return null;
  }
  return parsed.toString();
}

export class AuditTrail {
  private readonly logger: StructuredLogger;

  constructor(logger: StructuredLogger) {
    this.logger = logger;
  }

  /**
   * Record a structured audit entry for authorization decisions and critical actions.
   * Takes AuditEvent fields excluding timestamp. Returns recorded AuditEvent.
   */
  record(entry: Omit<AuditEvent, "recordedAt">): AuditEvent {
    const completed: AuditEvent = {
      ...entry,
      recordedAt: new Date().toISOString(),
    };
    this.logger.logInfo(entry.correlationId, `audit.${entry.action}`, "Audit trail recorded", {
      principal: entry.principal,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      outcome: entry.outcome,
      ...(entry.metadata ? { metadata: entry.metadata } : {}),
    });
    return completed;
  }
}
