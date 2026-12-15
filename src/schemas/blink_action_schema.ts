/**
 * Transport DTO validation for Solana Actions (Blinks) GET and POST endpoints.
 */

import { z } from "zod";
import { ValidationError } from "../core/errors.ts";
import { normalizeUserText, parseSolanaAddress } from "../core/security.ts";

const BlinkPostBodySchema = z
  .object({
    account: z.string().min(32).max(44),
  })
  .strict();

export interface ValidatedBlinkQuery {
  readonly tokenAddress: string;
  readonly buyUsd: number;
}

export interface ValidatedBlinkPost {
  readonly tokenAddress: string;
  readonly buyUsd: number;
  readonly account: string;
}

/**
 * Parse and validate Solana Action Blink GET query parameters.
 *
 * Input path guarantees:
 * 1. Valid input: optional tokenAddress (defaults to Wrapped SOL) and buyUsd in [1, 1_000_000] returns ValidatedBlinkQuery.
 * 2. Worst plausible input: whitespace-padded mint, empty string, or string number is normalized or rejected with field guidance.
 * 3. Adversarial input: unknown query keys or oversized strings are rejected fail-closed.
 *
 * Takes raw query object and correlationId. Returns ValidatedBlinkQuery. Raises ValidationError.
 */
export function parseBlinkGetQuery(
  rawQuery: { readonly token?: unknown; readonly amount?: unknown; readonly [extraKey: string]: unknown },
  correlationId: string,
): ValidatedBlinkQuery {
  const allowed = new Set(["token", "amount"]);
  const extraKey = Object.keys(rawQuery).find((keyName) => !allowed.has(keyName));
  if (extraKey) {
    throw new ValidationError({
      operation: "parse_blink_get_query",
      layer: "schema",
      correlationId,
      userMessage: `Unexpected Blink parameter "${extraKey}" was included.`,
      nextStep: "Use only token and amount query parameters.",
    });
  }

  const defaultSolMint = "So11111111111111111111111111111111111111112";
  const rawToken = typeof rawQuery.token === "string" ? normalizeUserText(rawQuery.token) : "";
  const tokenAddress = rawToken.length === 0 ? defaultSolMint : parseSolanaAddress(rawToken);
  if (!tokenAddress) {
    throw new ValidationError({
      operation: "parse_blink_get_query",
      layer: "schema",
      correlationId,
      userMessage: "The token address in this Blink link is not a valid Solana mint.",
      nextStep: "Replace the token parameter with a 32-to-44 character Solana mint address.",
      fieldErrors: { token: "Invalid Solana token mint address." },
    });
  }

  let buyUsd = 100;
  if (rawQuery.amount !== undefined && rawQuery.amount !== "") {
    const candidate = Number(normalizeUserText(String(rawQuery.amount)).replace(/,/g, ""));
    if (!Number.isFinite(candidate) || candidate < 1 || candidate > 1_000_000) {
      throw new ValidationError({
        operation: "parse_blink_get_query",
        layer: "schema",
        correlationId,
        userMessage: "Choose a swap test amount between $1 and $1,000,000.",
        nextStep: "Enter an amount between 1 and 1,000,000 USD and run the Blink check again.",
        fieldErrors: { amount: "Amount must be between 1 and 1,000,000." },
      });
    }
    buyUsd = candidate;
  }

  return { tokenAddress, buyUsd };
}

/**
 * Parse and validate Solana Action Blink POST execution payload.
 *
 * Input path guarantees:
 * 1. Valid input: JSON body containing a valid Solana account public key plus valid query params returns ValidatedBlinkPost.
 * 2. Worst plausible input: missing account, blank account, or non-JSON payload returns an actionable ValidationError.
 * 3. Adversarial input: extra unexpected fields on body or malformed account address fail strict Zod validation.
 *
 * Takes raw query, raw JSON body, and correlationId. Returns ValidatedBlinkPost. Raises ValidationError.
 */
export function parseBlinkPostInput(
  rawQuery: { readonly token?: unknown; readonly amount?: unknown },
  rawBody: unknown,
  correlationId: string,
): ValidatedBlinkPost {
  const query = parseBlinkGetQuery(rawQuery, correlationId);
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    throw new ValidationError({
      operation: "parse_blink_post_input",
      layer: "schema",
      correlationId,
      userMessage: "Your wallet client sent an empty transaction request.",
      nextStep: "Connect a Solana wallet and submit the Blink action again.",
    });
  }

  const candidateRecord = rawBody as Record<string, unknown>;
  const rawAccount = typeof candidateRecord.account === "string" ? normalizeUserText(candidateRecord.account) : "";
  const parsedAccount = rawAccount.length <= 80 ? parseSolanaAddress(rawAccount) : null;
  if (!parsedAccount) {
    throw new ValidationError({
      operation: "parse_blink_post_input",
      layer: "schema",
      correlationId,
      userMessage: "Your connected wallet address could not be verified as a Solana public key.",
      nextStep: "Reconnect your Solana wallet and approve the Blink check again.",
      fieldErrors: { account: "Valid Solana wallet public key required." },
    });
  }

  const checked = BlinkPostBodySchema.safeParse({
    ...candidateRecord,
    account: parsedAccount,
  });
  if (!checked.success) {
    throw new ValidationError({
      operation: "parse_blink_post_input",
      layer: "schema",
      correlationId,
      userMessage: "The Blink transaction request contained unexpected fields.",
      nextStep: "Submit only the Solana wallet account field.",
    });
  }

  return {
    tokenAddress: query.tokenAddress,
    buyUsd: query.buyUsd,
    account: checked.data.account,
  };
}
