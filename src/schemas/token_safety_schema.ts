/**
 * Transport DTO validation for pre-swap Solana token safety checks.
 */

import { z } from "zod";
import { ValidationError } from "../core/errors.ts";
import { normalizeUserText, parseSolanaAddress } from "../core/security.ts";

const TokenCheckSchema = z
  .object({
    address: z.string().min(1).max(80),
    buyUsd: z.number().finite().min(1).max(10_000_000).default(250),
  })
  .strict();

export interface ValidatedTokenCheckInput {
  readonly address: string;
  readonly buyUsd: number;
}

/**
 * Parse and validate pre-swap token safety query parameters.
 *
 * Input path guarantees:
 * 1. Valid input: a trimmed 32-to-44 character Solana base58 mint address and finite buyUsd in [1, 10_000_000] returns ValidatedTokenCheckInput.
 * 2. Worst plausible input: empty strings, trailing tabs/newlines, NaN, negative or huge buyUsd, or unknown fields return a field-level ValidationError with a concrete fix.
 * 3. Adversarial input: 100k-character strings, EVM hex addresses, path traversal strings, or bidi/control bytes are bounded, stripped, and rejected by the base58 allowlist.
 *
 * Takes raw query object and correlationId. Returns ValidatedTokenCheckInput. Raises ValidationError.
 */
export function parseTokenCheckInput(
  rawQuery: { readonly address?: unknown; readonly buyUsd?: unknown; readonly [extraKey: string]: unknown },
  correlationId: string,
): ValidatedTokenCheckInput {
  const knownKeys = new Set(["address", "buyUsd"]);
  const unknownKeys = Object.keys(rawQuery).filter((keyName) => !knownKeys.has(keyName));
  if (unknownKeys.length > 0) {
    throw new ValidationError({
      operation: "parse_token_check_input",
      layer: "schema",
      correlationId,
      userMessage: `Unexpected query field "${unknownKeys[0]}" was sent with your token check.`,
      nextStep: "Remove unrecognized fields and provide only address and buyUsd.",
    });
  }

  const rawAddress = typeof rawQuery.address === "string" ? normalizeUserText(rawQuery.address) : "";
  if (rawAddress.length === 0) {
    throw new ValidationError({
      operation: "parse_token_check_input",
      layer: "schema",
      correlationId,
      userMessage: "Tell us which Solana token address you want to check.",
      nextStep: "Paste a Solana token mint address (32 to 44 base58 characters) and try again.",
      fieldErrors: { address: "Enter a Solana token address." },
    });
  }

  if (rawAddress.length > 80) {
    throw new ValidationError({
      operation: "parse_token_check_input",
      layer: "schema",
      correlationId,
      userMessage: "That token address is longer than any Solana address.",
      nextStep: "Paste a single 32-to-44 character Solana mint address without extra text.",
      fieldErrors: { address: "Address must be at most 44 characters." },
    });
  }

  const parsedAddress = parseSolanaAddress(rawAddress);
  if (!parsedAddress) {
    throw new ValidationError({
      operation: "parse_token_check_input",
      layer: "schema",
      correlationId,
      userMessage: "That does not look like a Solana token address.",
      nextStep: "Paste a base58 Solana mint address (for example So11111111111111111111111111111111111111112).",
      fieldErrors: { address: "Use 32 to 44 base58 characters (no 0, O, I, or l)." },
    });
  }

  let numericBuyUsd = 250;
  if (rawQuery.buyUsd !== undefined && rawQuery.buyUsd !== "") {
    const candidate =
      typeof rawQuery.buyUsd === "number"
        ? rawQuery.buyUsd
        : typeof rawQuery.buyUsd === "string"
          ? Number(normalizeUserText(rawQuery.buyUsd).replace(/,/g, ""))
          : Number.NaN;
    if (!Number.isFinite(candidate)) {
      throw new ValidationError({
        operation: "parse_token_check_input",
        layer: "schema",
        correlationId,
        userMessage: "Enter a number for the trade amount in USD.",
        nextStep: "Choose a trade size between $1 and $10,000,000.",
        fieldErrors: { buyUsd: "Enter a number between 1 and 10,000,000." },
      });
    }
    numericBuyUsd = candidate;
  }

  const checked = TokenCheckSchema.safeParse({ address: parsedAddress, buyUsd: numericBuyUsd });
  if (!checked.success) {
    throw new ValidationError({
      operation: "parse_token_check_input",
      layer: "schema",
      correlationId,
      userMessage: "Choose a trade size between $1 and $10,000,000.",
      nextStep: "Adjust your USD swap size into the $1 to $10,000,000 range and check again.",
      fieldErrors: { buyUsd: "Trade size must be between $1 and $10,000,000." },
    });
  }

  return checked.data;
}

const TokenSearchSchema = z
  .object({
    query: z.string().min(2).max(64),
  })
  .strict();

export interface ValidatedTokenSearchInput {
  readonly query: string;
}

/**
 * Parse and validate Solana token name, symbol, or address search query.
 *
 * Input path guarantees:
 * 1. Valid input: a 2-to-64 character ticker or name such as "bonk" or "jupiter" returns ValidatedTokenSearchInput.
 * 2. Worst plausible input: whitespace-only, 1-char query, or trailing tabs returns an actionable ValidationError.
 * 3. Adversarial input: control bytes, bidi overrides, extra keys, or 10k-character queries are stripped or rejected fail-closed.
 *
 * Takes raw query map and correlationId. Returns ValidatedTokenSearchInput. Raises ValidationError.
 */
export function parseTokenSearchInput(
  rawQuery: { readonly query?: unknown; readonly [extraKey: string]: unknown },
  correlationId: string,
): ValidatedTokenSearchInput {
  const extraKey = Object.keys(rawQuery).find((keyName) => keyName !== "query");
  if (extraKey) {
    throw new ValidationError({
      operation: "parse_token_search_input",
      layer: "schema",
      correlationId,
      userMessage: `Unexpected query field "${extraKey}" was included in your token search.`,
      nextStep: "Send only the query parameter.",
    });
  }

  const cleaned = typeof rawQuery.query === "string" ? normalizeUserText(rawQuery.query) : "";
  const checked = TokenSearchSchema.safeParse({ query: cleaned });
  if (!checked.success) {
    throw new ValidationError({
      operation: "parse_token_search_input",
      layer: "schema",
      correlationId,
      userMessage: "Type at least 2 characters (a token name, ticker, or Solana address) to search.",
      nextStep: "Enter a token name like bonk or jup (2 to 64 characters) and search again.",
      fieldErrors: { query: "Enter 2 to 64 characters." },
    });
  }
  return checked.data;
}
