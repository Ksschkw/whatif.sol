/**
 * Transport DTO validation for Solana wallet digest requests.
 */

import { z } from "zod";
import { ValidationError } from "../core/errors.ts";
import { normalizeUserText, parseSolanaAddress } from "../core/security.ts";

const WalletDigestSchema = z
  .object({
    wallet: z.string().min(32).max(44),
  })
  .strict();

export interface ValidatedWalletDigestInput {
  readonly wallet: string;
}

/**
 * Parse and validate a Solana wallet address for the weekly wallet digest.
 *
 * Input path guarantees:
 * 1. Valid input: a trimmed 32-to-44 character base58 Solana wallet public key returns ValidatedWalletDigestInput.
 * 2. Worst plausible input: empty query, pasted whitespace/newlines, or non-Solana addresses return a specific field error.
 * 3. Adversarial input: extra parameters, oversized payloads, or bidi/control characters are stripped or rejected fail-closed.
 *
 * Takes raw query object and correlationId. Returns ValidatedWalletDigestInput. Raises ValidationError.
 */
export function parseWalletDigestInput(
  rawQuery: { readonly wallet?: unknown; readonly [extraKey: string]: unknown },
  correlationId: string,
): ValidatedWalletDigestInput {
  const extraKey = Object.keys(rawQuery).find((keyName) => keyName !== "wallet");
  if (extraKey) {
    throw new ValidationError({
      operation: "parse_wallet_digest_input",
      layer: "schema",
      correlationId,
      userMessage: `Unexpected query field "${extraKey}" was sent with your wallet lookup.`,
      nextStep: "Provide only the wallet parameter.",
    });
  }

  const rawWallet = typeof rawQuery.wallet === "string" ? normalizeUserText(rawQuery.wallet) : "";
  if (rawWallet.length === 0) {
    throw new ValidationError({
      operation: "parse_wallet_digest_input",
      layer: "schema",
      correlationId,
      userMessage: "Connect your Solana wallet or paste a wallet address to build a digest.",
      nextStep: "Paste a 32-to-44 character Solana wallet address and try again.",
      fieldErrors: { wallet: "Enter or connect a Solana wallet address." },
    });
  }

  const parsedWallet = rawWallet.length <= 80 ? parseSolanaAddress(rawWallet) : null;
  if (!parsedWallet) {
    throw new ValidationError({
      operation: "parse_wallet_digest_input",
      layer: "schema",
      correlationId,
      userMessage: "That wallet address is not a valid Solana public key.",
      nextStep: "Copy your Solana address from Phantom or Solflare and paste it without extra text.",
      fieldErrors: { wallet: "Use a valid 32-to-44 character base58 Solana address." },
    });
  }

  const checked = WalletDigestSchema.safeParse({ wallet: parsedWallet });
  if (!checked.success) {
    throw new ValidationError({
      operation: "parse_wallet_digest_input",
      layer: "schema",
      correlationId,
      userMessage: "That wallet address could not be verified as a Solana public key.",
      nextStep: "Paste a valid Solana wallet address and retry.",
      fieldErrors: { wallet: "Address must be 32 to 44 base58 characters." },
    });
  }

  return checked.data;
}
