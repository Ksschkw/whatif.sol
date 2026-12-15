/**
 * Business logic for Solana Actions (Blinks): builds live safety metadata and
 * constructs valid unsigned Solana Memo safety-attestation transactions.
 * Never imports another service, router, or database driver.
 */

import type { AppConfig } from "../core/config.ts";
import { NotFoundError, ValidationError } from "../core/errors.ts";
import type { AuditTrail } from "../core/security.ts";
import {
  estimateAmmSlippagePct,
  evaluateTokenSafety,
} from "../models/entities/token_safety_model.ts";
import type { BlinkActionMetadata, BlinkExecutionPayload } from "../models/entities/blink_action_model.ts";
import type { CoinGeckoMarketCrud } from "../crud/coingecko_market_crud.ts";
import type { SolanaRpcCrud } from "../crud/solana_rpc_crud.ts";
import type { WalletSnapshotCrud } from "../crud/wallet_snapshot_crud.ts";
import type { ValidatedBlinkPost, ValidatedBlinkQuery } from "../schemas/blink_action_schema.ts";

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

function decodeBase58Fixed32(encoded: string): Uint8Array {
  const bytes = [0];
  for (let i = 0; i < encoded.length; i += 1) {
    const alphabetIndex = BASE58_ALPHABET.indexOf(encoded[i]);
    if (alphabetIndex < 0) throw new Error("Invalid base58 character");
    let carry = alphabetIndex;
    for (let j = 0; j < bytes.length; j += 1) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  let leadingZeros = 0;
  for (let i = 0; i < encoded.length && encoded[i] === "1"; i += 1) {
    leadingZeros += 1;
  }
  const output = new Uint8Array(32);
  const decoded = new Uint8Array(bytes.reverse());
  const start = Math.max(0, 32 - decoded.length - leadingZeros);
  const sliceLen = Math.min(decoded.length, 32 - start);
  output.set(decoded.subarray(decoded.length - sliceLen), 32 - sliceLen);
  return output;
}

function encodeCompactU16(lengthValue: number): number[] {
  const result: number[] = [];
  let remaining = lengthValue;
  while (true) {
    const lowest7 = remaining & 0x7f;
    remaining >>= 7;
    if (remaining === 0) {
      result.push(lowest7);
      break;
    }
    result.push(lowest7 | 0x80);
  }
  return result;
}

function buildUnsignedMemoTransactionBase64(
  payerPublicKey: string,
  recentBlockhash: string,
  memoText: string,
): string {
  const payerBytes = decodeBase58Fixed32(payerPublicKey);
  const memoProgramBytes = decodeBase58Fixed32(MEMO_PROGRAM_ID);
  const blockhashBytes = decodeBase58Fixed32(recentBlockhash);
  const memoBytes = new TextEncoder().encode(memoText.slice(0, 240));

  const wireBytes: number[] = [
    1, // signature count = 1
    ...new Array<number>(64).fill(0), // empty signature slot
    1, // numRequiredSignatures
    0, // numReadonlySignedAccounts
    1, // numReadonlyUnsignedAccounts (Memo program)
    ...encodeCompactU16(2), // 2 account keys
    ...payerBytes,
    ...memoProgramBytes,
    ...blockhashBytes,
    ...encodeCompactU16(1), // 1 instruction
    1, // programIdIndex = 1 (Memo program)
    ...encodeCompactU16(1), // 1 account index
    0, // fee payer signer index = 0
    ...encodeCompactU16(memoBytes.length),
    ...memoBytes,
  ];

  return Buffer.from(wireBytes).toString("base64");
}

export class BlinkActionService {
  private readonly config: AppConfig;
  private readonly marketCrud: CoinGeckoMarketCrud;
  private readonly rpcCrud: SolanaRpcCrud;
  private readonly snapshotCrud: WalletSnapshotCrud;
  private readonly auditTrail: AuditTrail;

  constructor(
    config: AppConfig,
    marketCrud: CoinGeckoMarketCrud,
    rpcCrud: SolanaRpcCrud,
    snapshotCrud: WalletSnapshotCrud,
    auditTrail: AuditTrail,
  ) {
    this.config = config;
    this.marketCrud = marketCrud;
    this.rpcCrud = rpcCrud;
    this.snapshotCrud = snapshotCrud;
    this.auditTrail = auditTrail;
  }

  /**
   * Build Solana Action Blink metadata showing live CoinGecko + Solana RPC pre-swap verdict.
   * Takes ValidatedBlinkQuery, originBaseUrl, and correlationId. Returns BlinkActionMetadata.
   */
  async getBlinkMetadata(
    query: ValidatedBlinkQuery,
    originBaseUrl: string,
    correlationId: string,
  ): Promise<BlinkActionMetadata> {
    if (!this.config.featureFlags.feature_solana_blinks) {
      throw new ValidationError({
        operation: "get_blink_metadata",
        layer: "service",
        correlationId,
        userMessage: "Solana Blinks are currently turned off in this environment.",
        nextStep: "Enable FEATURE_SOLANA_BLINKS or run the safety check directly inside the app.",
      });
    }

    const [marketRecord, rpcSnapshot] = await Promise.all([
      this.marketCrud.getSolanaTokenBundle(query.tokenAddress, correlationId),
      this.rpcCrud.getTokenAuthorityAndHolders(query.tokenAddress, correlationId),
    ]);

    if (!marketRecord && rpcSnapshot.supplyUi === null) {
      throw new NotFoundError({
        operation: "get_blink_metadata",
        layer: "service",
        entityName: "solana_token",
        entityId: query.tokenAddress,
        correlationId,
        userMessage: "Could not find market or mint state for that Solana token.",
        nextStep: "Check the token mint address and reload the Blink.",
      });
    }

    const reserveUsd = marketRecord?.totalReserveUsd ?? 0;
    const slippagePct = estimateAmmSlippagePct(query.buyUsd, reserveUsd);
    const symbol = marketRecord?.symbol ?? "SPL";
    const verdict = evaluateTokenSafety({
      symbol,
      buyTradeUsd: query.buyUsd,
      totalReserveUsd: reserveUsd,
      estimatedSlippagePct: slippagePct,
      mintAuthorityRevoked: rpcSnapshot.mintAuthorityRevoked,
      freezeAuthorityRevoked: rpcSnapshot.freezeAuthorityRevoked,
      top10HoldersPct: marketRecord?.top10DistributionPct ?? rpcSnapshot.top10HoldersPct,
      poolAgeHours: null,
      sellPressurePct: 50,
    });

    const cleanOrigin = originBaseUrl.replace(/\/+$/, "");
    return {
      type: "action",
      icon: `${cleanOrigin}/icon.svg`,
      title: `Pre-Swap Safety Check: ${symbol} (${verdict.safetyGrade.toUpperCase()})`,
      description: `${verdict.plainSummary} ${verdict.findings.slice(0, 2).join(" ")} Powered by CoinGecko API & Solana RPC.`,
      label: `Record $${query.buyUsd} Safety Receipt`,
      links: {
        actions: [
          {
            type: "transaction",
            label: `Attest ${symbol} Safety ($${query.buyUsd})`,
            href: `${cleanOrigin}/api/actions/token-check?token=${encodeURIComponent(query.tokenAddress)}&amount={amount}`,
            parameters: [
              {
                name: "amount",
                label: "Swap amount in USD (e.g. 250)",
                required: false,
              },
            ],
          },
        ],
      },
    };
  }

  /**
   * Build an unsigned Solana Memo safety-attestation transaction for wallet signing and record an audit snapshot.
   * Takes ValidatedBlinkPost and correlationId. Returns BlinkExecutionPayload.
   */
  async createSafetyReceiptTransaction(
    inputPayload: ValidatedBlinkPost,
    correlationId: string,
  ): Promise<BlinkExecutionPayload> {
    if (!this.config.featureFlags.feature_solana_blinks) {
      throw new ValidationError({
        operation: "create_safety_receipt_transaction",
        layer: "service",
        correlationId,
        userMessage: "Solana Blinks are currently turned off in this environment.",
        nextStep: "Enable FEATURE_SOLANA_BLINKS before signing Blink receipts.",
      });
    }

    const [marketRecord, rpcSnapshot, recentBlockhash] = await Promise.all([
      this.marketCrud.getSolanaTokenBundle(inputPayload.tokenAddress, correlationId),
      this.rpcCrud.getTokenAuthorityAndHolders(inputPayload.tokenAddress, correlationId),
      this.rpcCrud.getLatestBlockhash(correlationId),
    ]);

    const reserveUsd = marketRecord?.totalReserveUsd ?? 0;
    const slippagePct = estimateAmmSlippagePct(inputPayload.buyUsd, reserveUsd);
    const symbol = marketRecord?.symbol ?? "SPL";
    const verdict = evaluateTokenSafety({
      symbol,
      buyTradeUsd: inputPayload.buyUsd,
      totalReserveUsd: reserveUsd,
      estimatedSlippagePct: slippagePct,
      mintAuthorityRevoked: rpcSnapshot.mintAuthorityRevoked,
      freezeAuthorityRevoked: rpcSnapshot.freezeAuthorityRevoked,
      top10HoldersPct: marketRecord?.top10DistributionPct ?? rpcSnapshot.top10HoldersPct,
      poolAgeHours: null,
      sellPressurePct: 50,
    });

    const memoLine = `Playbook-WhatIf.sol | token=${symbol} (${inputPayload.tokenAddress.slice(0, 8)}) | usd=${inputPayload.buyUsd} | grade=${verdict.safetyGrade} | slip=${slippagePct}%`;
    const transactionBase64 = buildUnsignedMemoTransactionBase64(
      inputPayload.account,
      recentBlockhash,
      memoLine,
    );

    const snapshotId = `${inputPayload.account.slice(0, 8)}-${inputPayload.tokenAddress.slice(0, 8)}-${correlationId.slice(0, 12)}`;
    await this.snapshotCrud.createAttestation({
      id: snapshotId,
      walletAddress: inputPayload.account,
      tokenAddress: inputPayload.tokenAddress,
      safetyGrade: verdict.safetyGrade,
      correlationId,
      createdAtIso: new Date().toISOString(),
    });

    this.auditTrail.record({
      principal: inputPayload.account,
      action: "blink_safety_receipt_created",
      resourceType: "solana_token",
      resourceId: inputPayload.tokenAddress,
      outcome: "succeeded",
      correlationId,
      metadata: {
        safetyGrade: verdict.safetyGrade,
        buyUsd: inputPayload.buyUsd,
        slippagePct,
      },
    });

    return {
      type: "transaction",
      transaction: transactionBase64,
      message: `${verdict.plainSummary} Sign to record this pre-swap safety receipt on Solana.`,
    };
  }
}
