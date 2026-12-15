/**
 * Transport DTO validation for Solana LP Reality Check and RWA simulation endpoints.
 */

import { z } from "zod";
import { ValidationError } from "../core/errors.ts";
import { normalizeUserText, parseSolanaAddress } from "../core/security.ts";

const PoolCheckSchema = z
  .object({
    address: z.string().min(32).max(44),
    depositUsd: z.number().finite().min(10).max(50_000_000).default(1000),
    days: z.number().int().min(1).max(365).default(30),
    priceMovePct: z.number().finite().min(-90).max(500).default(-35),
  })
  .strict();

export interface ValidatedPoolCheckInput {
  readonly address: string;
  readonly depositUsd: number;
  readonly days: number;
  readonly priceMovePct: number;
}

function parseOptionalNumber(
  rawField: unknown,
  fallback: number,
  fieldLabel: string,
  correlationId: string,
): number {
  if (rawField === undefined || rawField === "") return fallback;
  const parsed =
    typeof rawField === "number"
      ? rawField
      : typeof rawField === "string"
        ? Number(normalizeUserText(rawField).replace(/,/g, ""))
        : Number.NaN;
  if (!Number.isFinite(parsed)) {
    throw new ValidationError({
      operation: "parse_pool_check_input",
      layer: "schema",
      correlationId,
      userMessage: `Enter a valid number for ${fieldLabel}.`,
      nextStep: `Provide a numeric ${fieldLabel} and run the pool check again.`,
      fieldErrors: { [fieldLabel]: `Enter a valid number for ${fieldLabel}.` },
    });
  }
  return parsed;
}

/**
 * Parse and validate LP Reality Check query parameters.
 *
 * Input path guarantees:
 * 1. Valid input: a valid Solana pool or token address plus bounded depositUsd, days, and priceMovePct returns ValidatedPoolCheckInput.
 * 2. Worst plausible input: empty address, out-of-range horizon (>365 days), negative deposit, or comma-formatted numbers trigger clear field errors or safe normalization.
 * 3. Adversarial input: unknown query keys, oversized strings, or non-finite numbers are rejected before any outbound API call.
 *
 * Takes raw query parameters and correlationId. Returns ValidatedPoolCheckInput. Raises ValidationError.
 */
export function parsePoolCheckInput(
  rawQuery: {
    readonly address?: unknown;
    readonly depositUsd?: unknown;
    readonly days?: unknown;
    readonly priceMovePct?: unknown;
    readonly [extraKey: string]: unknown;
  },
  correlationId: string,
): ValidatedPoolCheckInput {
  const allowedKeys = new Set(["address", "depositUsd", "days", "priceMovePct"]);
  const extraKey = Object.keys(rawQuery).find((keyName) => !allowedKeys.has(keyName));
  if (extraKey) {
    throw new ValidationError({
      operation: "parse_pool_check_input",
      layer: "schema",
      correlationId,
      userMessage: `Unexpected query field "${extraKey}" was included in your pool request.`,
      nextStep: "Send only address, depositUsd, days, and priceMovePct.",
    });
  }

  const rawAddress = typeof rawQuery.address === "string" ? normalizeUserText(rawQuery.address) : "";
  const parsedAddress = rawAddress.length > 0 && rawAddress.length <= 80 ? parseSolanaAddress(rawAddress) : null;
  if (!parsedAddress) {
    throw new ValidationError({
      operation: "parse_pool_check_input",
      layer: "schema",
      correlationId,
      userMessage: "Tell us which Solana pool or token address you want to test.",
      nextStep: "Paste a 32-to-44 character Solana pool or token address.",
      fieldErrors: { address: "Enter a valid Solana pool or token address." },
    });
  }

  const depositUsd = parseOptionalNumber(rawQuery.depositUsd, 1000, "depositUsd", correlationId);
  const days = Math.round(parseOptionalNumber(rawQuery.days, 30, "days", correlationId));
  const priceMovePct = parseOptionalNumber(rawQuery.priceMovePct, -35, "priceMovePct", correlationId);

  const checked = PoolCheckSchema.safeParse({ address: parsedAddress, depositUsd, days, priceMovePct });
  if (!checked.success) {
    throw new ValidationError({
      operation: "parse_pool_check_input",
      layer: "schema",
      correlationId,
      userMessage: "One of your simulation bounds is outside the supported range ($10-$50M deposit, 1-365 days, -90% to +500% move).",
      nextStep: "Adjust depositUsd, days, or priceMovePct into range and try again.",
    });
  }

  return checked.data;
}
