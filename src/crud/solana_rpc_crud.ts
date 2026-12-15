/**
 * Outbound Solana JSON-RPC client for onchain mint authority, freeze authority,
 * largest holder concentration, wallet SPL balances, and latest blockhash.
 * Single-entity CRUD boundary; never imports services, schemas, or other CRUD files.
 */

import type { AppConfig } from "../core/config.ts";
import type { OutboundDependencyPolicy } from "../core/resilience.ts";
import { validateSafeExternalUrl } from "../core/security.ts";

export type RpcFetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface SolanaMintAuthoritySnapshot {
  readonly mintAuthorityRevoked: boolean | null;
  readonly freezeAuthorityRevoked: boolean | null;
  readonly supplyUi: number | null;
  readonly top10HoldersPct: number | null;
  readonly top1HolderPct: number | null;
}

export interface SolanaWalletSplAccount {
  readonly mintAddress: string;
  readonly uiAmount: number;
  readonly decimals: number;
}

export interface SolanaWalletOnchainBalances {
  readonly solBalance: number;
  readonly tokenAccounts: readonly SolanaWalletSplAccount[];
}

const SPL_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

function readRpcRecord(source: unknown, fieldName: string): Record<string, unknown> | null {
  if (!source || typeof source !== "object" || Array.isArray(source)) return null;
  const nested = (source as Record<string, unknown>)[fieldName];
  if (!nested || typeof nested !== "object" || Array.isArray(nested)) return null;
  return nested as Record<string, unknown>;
}

export class SolanaRpcCrud {
  private readonly config: AppConfig;
  private readonly policy: OutboundDependencyPolicy;
  private readonly fetchFn: RpcFetchLike;

  constructor(config: AppConfig, policy: OutboundDependencyPolicy, fetchFn: RpcFetchLike = fetch) {
    this.config = config;
    this.policy = policy;
    this.fetchFn = fetchFn;
  }

  private async rpcCall<T>(
    methodName: string,
    rpcParams: readonly unknown[],
    signal: AbortSignal,
  ): Promise<T> {
    const safeUrl = validateSafeExternalUrl(this.config.solanaRpcUrl);
    if (!safeUrl) {
      throw new Error("Configured SOLANA_RPC_URL failed HTTPS/SSRF validation.");
    }

    const response = await this.fetchFn(safeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: methodName,
        params: rpcParams,
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(`Solana RPC HTTP ${response.status}`);
    }

    const parsedJson = (await response.json()) as { result?: T; error?: { message?: string } };
    if (parsedJson.error) {
      throw new Error(parsedJson.error.message ?? "Solana RPC returned an error payload");
    }
    return parsedJson.result as T;
  }

  /**
   * Read SPL mint authority, freeze authority, total supply, and top-10 holder concentration directly from Solana RPC.
   * Takes mintAddress and correlationId. Returns SolanaMintAuthoritySnapshot.
   */
  async getTokenAuthorityAndHolders(
    mintAddress: string,
    correlationId: string,
  ): Promise<SolanaMintAuthoritySnapshot> {
    const execution = await this.policy.execute<SolanaMintAuthoritySnapshot>({
      correlationId,
      operation: "solana_rpc.get_token_authority",
      idempotent: true,
      executePrimary: async (signal) => {
        const [accountResult, largestResult] = await Promise.all([
          this.rpcCall<Record<string, unknown>>("getAccountInfo", [mintAddress, { encoding: "jsonParsed" }], signal),
          this.rpcCall<{
            value?: Array<{ uiAmount?: number | null; amount?: string }>;
          }>("getTokenLargestAccounts", [mintAddress], signal).catch(() => ({ value: [] })),
        ]);

        const accountValue = readRpcRecord(accountResult, "value");
        const parsedFields = readRpcRecord(readRpcRecord(readRpcRecord(accountValue, "data"), "parsed"), "info");
        const mintAuthorityRevoked =
          parsedFields === null ? null : parsedFields.mintAuthority === null;
        const freezeAuthorityRevoked =
          parsedFields === null ? null : parsedFields.freezeAuthority === null;

        let supplyUi: number | null = null;
        if (typeof parsedFields?.supply === "string" && typeof parsedFields.decimals === "number") {
          const rawSupply = Number.parseFloat(parsedFields.supply);
          if (Number.isFinite(rawSupply)) {
            supplyUi = rawSupply / Math.pow(10, parsedFields.decimals);
          }
        }

        let top10HoldersPct: number | null = null;
        let top1HolderPct: number | null = null;
        const largestAccounts = largestResult?.value ?? [];
        if (supplyUi && supplyUi > 0 && largestAccounts.length > 0) {
          const firstUi = Number(largestAccounts[0]?.uiAmount ?? 0);
          top1HolderPct = Number(Math.min(100, (firstUi / supplyUi) * 100).toFixed(2));
          const top10Sum = largestAccounts
            .slice(0, 10)
            .reduce((acc, row) => acc + Number(row.uiAmount ?? 0), 0);
          top10HoldersPct = Number(Math.min(100, (top10Sum / supplyUi) * 100).toFixed(2));
        }

        return {
          mintAuthorityRevoked,
          freezeAuthorityRevoked,
          supplyUi,
          top10HoldersPct,
          top1HolderPct,
        };
      },
      executeFallback: async () => ({
        mintAuthorityRevoked: null,
        freezeAuthorityRevoked: null,
        supplyUi: null,
        top10HoldersPct: null,
        top1HolderPct: null,
      }),
    });

    if (!execution.ok) {
      throw execution.error;
    }

    return execution.payload;
  }

  /**
   * Read native SOL balance and all SPL / Token-2022 balances for a Solana wallet directly onchain.
   * Takes walletAddress and correlationId. Returns SolanaWalletOnchainBalances.
   */
  async getWalletTokenBalances(
    walletAddress: string,
    correlationId: string,
  ): Promise<SolanaWalletOnchainBalances> {
    const execution = await this.policy.execute<SolanaWalletOnchainBalances>({
      correlationId,
      operation: "solana_rpc.get_wallet_balances",
      idempotent: true,
      executePrimary: async (signal) => {
        const [lamportsResult, splResult, token2022Result] = await Promise.all([
          this.rpcCall<{ value?: number }>("getBalance", [walletAddress], signal),
          this.rpcCall<{ value?: Array<Record<string, unknown>> }>(
            "getParsedTokenAccountsByOwner",
            [walletAddress, { programId: SPL_TOKEN_PROGRAM_ID }, { encoding: "jsonParsed" }],
            signal,
          ),
          this.rpcCall<{ value?: Array<Record<string, unknown>> }>(
            "getParsedTokenAccountsByOwner",
            [walletAddress, { programId: TOKEN_2022_PROGRAM_ID }, { encoding: "jsonParsed" }],
            signal,
          ).catch(() => ({ value: [] })),
        ]);

        const solBalance = Number(((lamportsResult?.value ?? 0) / 1_000_000_000).toFixed(6));
        const combinedRows = [...(splResult?.value ?? []), ...(token2022Result?.value ?? [])];
        const byMint = new Map<string, SolanaWalletSplAccount>();

        for (const row of combinedRows) {
          const accountRecord = readRpcRecord(row, "account");
          const accountFields = readRpcRecord(readRpcRecord(readRpcRecord(accountRecord, "data"), "parsed"), "info");
          const tokenAmountRecord = readRpcRecord(accountFields, "tokenAmount");
          const mintAddress = typeof accountFields?.mint === "string" ? accountFields.mint : undefined;
          const uiAmount = typeof tokenAmountRecord?.uiAmount === "number" ? tokenAmountRecord.uiAmount : 0;
          const decimals = typeof tokenAmountRecord?.decimals === "number" ? tokenAmountRecord.decimals : 0;
          if (!mintAddress || !Number.isFinite(uiAmount) || uiAmount <= 0) continue;

          const existing = byMint.get(mintAddress);
          byMint.set(mintAddress, {
            mintAddress,
            uiAmount: (existing?.uiAmount ?? 0) + uiAmount,
            decimals,
          });
        }

        return {
          solBalance,
          tokenAccounts: [...byMint.values()].slice(0, 40),
        };
      },
      executeFallback: async () => ({
        solBalance: 0,
        tokenAccounts: [],
      }),
    });

    if (!execution.ok) {
      throw execution.error;
    }
    return execution.payload;
  }

  /**
   * Fetch a recent Solana blockhash for building valid unsigned Blink transactions.
   * Takes correlationId. Returns base58 blockhash string.
   */
  async getLatestBlockhash(correlationId: string): Promise<string> {
    const execution = await this.policy.execute<string>({
      correlationId,
      operation: "solana_rpc.get_latest_blockhash",
      idempotent: true,
      executePrimary: async (signal) => {
        const resultPayload = await this.rpcCall<{ value?: { blockhash?: string } }>(
          "getLatestBlockhash",
          [{ commitment: "finalized" }],
          signal,
        );
        const blockhash = resultPayload?.value?.blockhash;
        if (!blockhash) throw new Error("Empty blockhash from Solana RPC");
        return blockhash;
      },
    });

    if (!execution.ok) {
      throw execution.error;
    }
    return execution.payload;
  }
}
