/**
 * Outbound persistence/query client for CoinGecko Pro/Demo API and GeckoTerminal fallback.
 * Single-entity CRUD boundary; never imports services, schemas, or other CRUD files.
 */

import type { AppConfig, CoinGeckoTier } from "../core/config.ts";
import type { OutboundDependencyPolicy } from "../core/resilience.ts";
import { validateSafeExternalUrl } from "../core/security.ts";

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface CoinGeckoTokenRecord {
  readonly address: string;
  readonly name: string;
  readonly symbol: string;
  readonly priceUsd: number;
  readonly marketCapUsd: number | null;
  readonly fdvUsd: number | null;
  readonly totalReserveUsd: number;
  readonly volume24hUsd: number;
  readonly gtScore: number | null;
  readonly top10DistributionPct: number | null;
  readonly top1HolderPct: number | null;
  readonly topPools: readonly {
    readonly poolAddress: string;
    readonly dexName: string;
    readonly pairLabel: string;
    readonly baseSymbol: string;
    readonly quoteSymbol: string;
    readonly reserveUsd: number;
    readonly volume24hUsd: number;
    readonly poolCreatedAtIso: string | null;
    readonly buys24h: number;
    readonly sells24h: number;
    readonly priceChange24hPct: number | null;
  }[];
  readonly sourceTier: CoinGeckoTier;
}

export interface CoinGeckoPoolHistoryRecord {
  readonly poolAddress: string;
  readonly poolName: string;
  readonly baseSymbol: string;
  readonly quoteSymbol: string;
  readonly reserveUsd: number;
  readonly volume24hUsd: number;
  readonly dailyCloses: readonly number[];
  readonly sourceTier: CoinGeckoTier;
}

export interface CoinGeckoWalletRecord {
  readonly balances: readonly {
    readonly mintAddress: string;
    readonly symbol: string;
    readonly name: string;
    readonly balance: number;
    readonly priceUsd: number | null;
    readonly valueUsd: number | null;
  }[];
  readonly realizedPnlUsd: number | null;
  readonly unrealizedPnlUsd: number | null;
  readonly sourceTier: CoinGeckoTier;
}

export interface CoinGeckoRwaRecord {
  readonly id: string;
  readonly symbol: string;
  readonly name: string;
  readonly assetType: string;
  readonly priceUsd: number;
  readonly priceChange24hPct: number;
  readonly volume24hUsd: number;
}

export interface CoinGeckoSearchPoolHit {
  readonly tokenAddress: string;
  readonly poolAddress: string;
  readonly symbol: string;
  readonly name: string;
  readonly pairLabel: string;
  readonly dexName: string;
  readonly priceUsd: number;
  readonly reserveUsd: number;
  readonly volume24hUsd: number;
}

export interface CoinGeckoFiatRatesRecord {
  readonly usdPerFiatUnit: Readonly<Record<string, number>>;
  readonly sourceTier: CoinGeckoTier;
}

interface CacheEntry {
  readonly expiresAtMs: number;
  readonly valuePayload: unknown;
}

type WireRecord = Record<string, unknown>;

function readWireRecord(source: unknown, fieldName: string): WireRecord | null {
  if (!source || typeof source !== "object" || Array.isArray(source)) return null;
  const nested = (source as WireRecord)[fieldName];
  if (!nested || typeof nested !== "object" || Array.isArray(nested)) return null;
  return nested as WireRecord;
}

function readWireValue(source: unknown, fieldName: string): unknown {
  if (!source || typeof source !== "object" || Array.isArray(source)) return undefined;
  return (source as WireRecord)[fieldName];
}

function toFiniteNumber(rawField: unknown, fallback = 0): number {
  if (typeof rawField === "number" && Number.isFinite(rawField)) return rawField;
  if (typeof rawField === "string") {
    const parsed = Number.parseFloat(rawField);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function toNullableFiniteNumber(rawField: unknown): number | null {
  if (rawField === null || rawField === undefined || rawField === "") return null;
  const parsed = typeof rawField === "number" ? rawField : Number.parseFloat(String(rawField));
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Turn a CoinGecko/GeckoTerminal pool list envelope into one hit per base token.
 * Takes the raw envelope and the most hits to keep. Returns CoinGeckoSearchPoolHit rows.
 */
function parsePoolHits(envelope: unknown, limit: number, skipAddresses: ReadonlySet<string> = new Set()): CoinGeckoSearchPoolHit[] {
  const rawPoolRows = readWireValue(envelope, "data");
  const poolRows = Array.isArray(rawPoolRows) ? (rawPoolRows as Array<WireRecord>) : [];
  const includedTokens = new Map<string, WireRecord>();
  const rawIncluded = readWireValue(envelope, "included");
  if (Array.isArray(rawIncluded)) {
    for (const incItem of rawIncluded) {
      const rec = incItem as WireRecord;
      const incId = typeof rec.id === "string" ? rec.id : "";
      const attrs = readWireRecord(rec, "attributes");
      if (incId && attrs) includedTokens.set(incId, attrs);
    }
  }

  const seenTokens = new Set<string>();
  const hits: CoinGeckoSearchPoolHit[] = [];

  for (const row of poolRows) {
    const attrs = readWireRecord(row, "attributes") ?? {};
    const rels = readWireRecord(row, "relationships");
    const baseRef = readWireRecord(readWireRecord(rels, "base_token"), "data");
    const dexRef = readWireRecord(readWireRecord(rels, "dex"), "data");
    const baseId = typeof baseRef?.id === "string" ? baseRef.id : "";
    const baseAttrs = includedTokens.get(baseId);
    const tokenAddress = String(baseAttrs?.address ?? baseId.replace(/^solana_/, ""));
    if (!tokenAddress || seenTokens.has(tokenAddress) || skipAddresses.has(tokenAddress)) continue;
    seenTokens.add(tokenAddress);

    const pairLabel = String(attrs.name ?? "TOKEN / SOL");
    const symbol = String(baseAttrs?.symbol ?? pairLabel.split("/")[0]?.trim() ?? "SPL");
    const name = String(baseAttrs?.name ?? symbol);
    const volObj = (attrs.volume_usd as WireRecord | undefined) ?? {};

    hits.push({
      tokenAddress,
      poolAddress: String(attrs.address ?? ""),
      symbol,
      name,
      pairLabel,
      dexName: String(dexRef?.id ?? "solana").replace(/-/g, " "),
      priceUsd: toFiniteNumber(attrs.base_token_price_usd, 0),
      reserveUsd: toFiniteNumber(attrs.reserve_in_usd, 0),
      volume24hUsd: toFiniteNumber(volObj.h24, 0),
    });
    if (hits.length >= limit) break;
  }

  return hits;
}

export class CoinGeckoMarketCrud {
  private readonly config: AppConfig;
  private readonly policy: OutboundDependencyPolicy;
  private readonly fetchFn: FetchLike;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly cacheTtlMs = 30_000;

  constructor(config: AppConfig, policy: OutboundDependencyPolicy, fetchFn: FetchLike = fetch) {
    this.config = config;
    this.policy = policy;
    this.fetchFn = fetchFn;
  }

  private async fetchJson(
    urlString: string,
    headers: Record<string, string>,
    signal: AbortSignal,
  ): Promise<unknown> {
    const safeUrl = validateSafeExternalUrl(urlString, [
      "pro-api.coingecko.com",
      "api.coingecko.com",
      "api.geckoterminal.com",
    ]);
    if (!safeUrl) {
      throw new Error("Blocked outbound request to unapproved CoinGecko host.");
    }
    const response = await this.fetchFn(safeUrl, {
      method: "GET",
      headers: { Accept: "application/json", ...headers },
      signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${new URL(safeUrl).hostname}`);
    }
    return await response.json();
  }

  private buildPrimaryHeaders(): Record<string, string> {
    if (!this.config.coingeckoApiKey) return {};
    return this.config.coingeckoTier === "pro"
      ? { "x-cg-pro-api-key": this.config.coingeckoApiKey }
      : { "x-cg-demo-api-key": this.config.coingeckoApiKey };
  }

  private readCache<T>(cacheKey: string): T | null {
    const entry = this.cache.get(cacheKey);
    if (!entry) return null;
    if (Date.now() > entry.expiresAtMs) {
      this.cache.delete(cacheKey);
      return null;
    }
    return entry.valuePayload as T;
  }

  private writeCache(cacheKey: string, valuePayload: unknown): void {
    if (this.cache.size > 200) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(cacheKey, { expiresAtMs: Date.now() + this.cacheTtlMs, valuePayload });
  }

  /**
   * Fetch Solana token market snapshot, info metadata, top pools, and (on Pro) top holders.
   * Uses CoinGecko Pro/Demo endpoints when a key is present, with typed GeckoTerminal fallback.
   * Takes Solana mint address and correlationId. Returns CoinGeckoTokenRecord or null when not listed.
   */
  async getSolanaTokenBundle(
    address: string,
    correlationId: string,
  ): Promise<CoinGeckoTokenRecord | null> {
    const cacheKey = `token:${this.config.coingeckoTier}:${address}`;
    const cached = this.readCache<CoinGeckoTokenRecord | null>(cacheKey);
    if (cached !== null) return cached;

    const encodedAddress = encodeURIComponent(address);
    const hasKey = this.config.coingeckoTier !== "public_fallback";

    const execution = await this.policy.execute<CoinGeckoTokenRecord | null>({
      correlationId,
      operation: "coingecko.get_solana_token_bundle",
      idempotent: true,
      executePrimary: async (signal) => {
        if (!hasKey) {
          throw new Error("COINGECKO_API_KEY unset; activating public GeckoTerminal fallback");
        }
        const headers = this.buildPrimaryHeaders();
        const base = this.config.coingeckoBaseUrl;
        const [tokenEnvelope, infoEnvelope, poolsEnvelope, holdersEnvelope] = await Promise.all([
          this.fetchJson(
            `${base}/onchain/networks/solana/tokens/${encodedAddress}?include=top_pools&include_composition=true`,
            headers,
            signal,
          ),
          this.fetchJson(`${base}/onchain/networks/solana/tokens/${encodedAddress}/info`, headers, signal).catch(
            () => null,
          ),
          this.fetchJson(
            `${base}/onchain/networks/solana/tokens/${encodedAddress}/pools?include=base_token,quote_token,dex&page=1`,
            headers,
            signal,
          ).catch(() => null),
          this.config.coingeckoTier === "pro"
            ? this.fetchJson(
                `${base}/onchain/networks/solana/tokens/${encodedAddress}/top_holders?holders=10`,
                headers,
                signal,
              ).catch(() => null)
            : Promise.resolve(null),
        ]);

        return this.normalizeTokenBundle(
          address,
          tokenEnvelope as WireRecord | null,
          infoEnvelope as WireRecord | null,
          poolsEnvelope as WireRecord | null,
          holdersEnvelope as WireRecord | null,
          this.config.coingeckoTier,
        );
      },
      executeFallback: async (_reason, signal) => {
        const gtBase = this.config.geckoterminalBaseUrl;
        const [tokenEnvelope, infoEnvelope, poolsEnvelope] = await Promise.all([
          this.fetchJson(`${gtBase}/networks/solana/tokens/${encodedAddress}?include=top_pools`, {}, signal),
          this.fetchJson(`${gtBase}/networks/solana/tokens/${encodedAddress}/info`, {}, signal).catch(() => null),
          this.fetchJson(
            `${gtBase}/networks/solana/tokens/${encodedAddress}/pools?include=base_token,quote_token,dex&page=1`,
            {},
            signal,
          ).catch(() => null),
        ]);

        return this.normalizeTokenBundle(
          address,
          tokenEnvelope as WireRecord | null,
          infoEnvelope as WireRecord | null,
          poolsEnvelope as WireRecord | null,
          null,
          "public_fallback",
        );
      },
    });

    if (!execution.ok) {
      throw execution.error;
    }

    if (execution.payload !== null) {
      this.writeCache(cacheKey, execution.payload);
    }
    return execution.payload;
  }

  private normalizeTokenBundle(
    address: string,
    tokenEnvelope: WireRecord | null,
    infoEnvelope: WireRecord | null,
    poolsEnvelope: WireRecord | null,
    holdersEnvelope: WireRecord | null,
    sourceTier: CoinGeckoTier,
  ): CoinGeckoTokenRecord | null {
    const tokenItem = readWireRecord(tokenEnvelope, "data");
    const tokenAttrs = readWireRecord(tokenItem, "attributes");
    if (!tokenAttrs) return null;
    const infoAttrs = readWireRecord(readWireRecord(infoEnvelope, "data"), "attributes") ?? {};

    const holdersMeta = (infoAttrs.holders as WireRecord | undefined) ?? {};
    const dist = (holdersMeta.distribution_percentage as WireRecord | undefined) ?? {};
    let top10DistributionPct = toNullableFiniteNumber(dist.top_10);

    let top1HolderPct: number | null = null;
    const holdersAttributes = readWireRecord(readWireRecord(holdersEnvelope, "data"), "attributes");
    const holderItems = holdersAttributes?.holders as Array<WireRecord> | undefined;
    if (Array.isArray(holderItems) && holderItems.length > 0) {
      top1HolderPct = toNullableFiniteNumber(holderItems[0]?.percentage);
      const sumTop10 = holderItems
        .slice(0, 10)
        .reduce((acc, row) => acc + toFiniteNumber(row.percentage, 0), 0);
      if (sumTop10 > 0) {
        top10DistributionPct = Number(sumTop10.toFixed(2));
      }
    }

    const rawPoolsField = readWireValue(poolsEnvelope, "data");
    const rawPools = Array.isArray(rawPoolsField) ? (rawPoolsField as Array<WireRecord>) : [];

    const includedById = new Map<string, WireRecord>();
    const rawIncluded = readWireValue(poolsEnvelope, "included");
    if (Array.isArray(rawIncluded)) {
      for (const rawInc of rawIncluded) {
        const inc = rawInc as WireRecord;
        const incId = typeof inc.id === "string" ? inc.id : null;
        const incAttrs = readWireRecord(inc, "attributes");
        if (incId && incAttrs) {
          includedById.set(incId, incAttrs);
        }
      }
    }

    const topPools = [...rawPools]
      .sort((left, right) => toFiniteNumber(readWireRecord(right, "attributes")?.reserve_in_usd, 0) - toFiniteNumber(readWireRecord(left, "attributes")?.reserve_in_usd, 0))
      .slice(0, 5)
      .map((poolItem) => {
      const attrs = readWireRecord(poolItem, "attributes") ?? {};
      const rels = readWireRecord(poolItem, "relationships");
      const tx24 = ((attrs.transactions as WireRecord | undefined)?.h24 ?? {}) as WireRecord;
      const pctChanges = (attrs.price_change_percentage as WireRecord | undefined) ?? {};
      const volObj = (attrs.volume_usd as WireRecord | undefined) ?? {};
      const dexData = readWireRecord(readWireRecord(rels, "dex"), "data");
      const baseData = readWireRecord(readWireRecord(rels, "base_token"), "data");
      const quoteData = readWireRecord(readWireRecord(rels, "quote_token"), "data");
      const dexRel = String(dexData?.id ?? "solana-dex").replace(/-/g, " ");
      const baseRelId = typeof baseData?.id === "string" ? baseData.id : "";
      const quoteRelId = typeof quoteData?.id === "string" ? quoteData.id : "";
      const baseSymbol = String(includedById.get(baseRelId)?.symbol ?? attrs.name ?? "TOKEN").split("/")[0].trim();
      const quoteSymbol = String(includedById.get(quoteRelId)?.symbol ?? "SOL");

      return {
        poolAddress: String(attrs.address ?? poolItem.id ?? "").replace(/^solana_/, ""),
        dexName: dexRel,
        pairLabel: String(attrs.name ?? `${baseSymbol}/${quoteSymbol}`),
        baseSymbol,
        quoteSymbol,
        reserveUsd: toFiniteNumber(attrs.reserve_in_usd, 0),
        volume24hUsd: toFiniteNumber(volObj.h24, 0),
        poolCreatedAtIso: typeof attrs.pool_created_at === "string" ? attrs.pool_created_at : null,
        buys24h: toFiniteNumber(tx24.buys, 0),
        sells24h: toFiniteNumber(tx24.sells, 0),
        priceChange24hPct: toNullableFiniteNumber(pctChanges.h24),
      };
    });

    const vol24h = (tokenAttrs.volume_usd as Record<string, unknown> | undefined)?.h24;
    return {
      address,
      name: String(tokenAttrs.name ?? infoAttrs.name ?? "Unknown Token"),
      symbol: String(tokenAttrs.symbol ?? infoAttrs.symbol ?? "TOKEN"),
      priceUsd: toFiniteNumber(tokenAttrs.price_usd, 0),
      marketCapUsd: toNullableFiniteNumber(tokenAttrs.market_cap_usd),
      fdvUsd: toNullableFiniteNumber(tokenAttrs.fdv_usd),
      totalReserveUsd: toFiniteNumber(tokenAttrs.total_reserve_in_usd, topPools[0]?.reserveUsd ?? 0),
      volume24hUsd: toFiniteNumber(vol24h, topPools[0]?.volume24hUsd ?? 0),
      gtScore: toNullableFiniteNumber(infoAttrs.gt_score),
      top10DistributionPct,
      top1HolderPct,
      topPools,
      sourceTier,
    };
  }

  /**
   * Fetch Solana pool metadata and 30-day OHLCV candles for LP simulation.
   * Accepts either a Solana pool address directly or a token mint (resolving its top pool).
   * Takes address and correlationId. Returns CoinGeckoPoolHistoryRecord or null.
   */
  async getSolanaPoolWithHistory(
    address: string,
    correlationId: string,
  ): Promise<CoinGeckoPoolHistoryRecord | null> {
    const cacheKey = `pool:${this.config.coingeckoTier}:${address}`;
    const cached = this.readCache<CoinGeckoPoolHistoryRecord | null>(cacheKey);
    if (cached !== null) return cached;

    const encodedAddress = encodeURIComponent(address);
    const hasKey = this.config.coingeckoTier !== "public_fallback";

    const loadFromRoot = async (
      rootUrl: string,
      prefix: string,
      headers: Record<string, string>,
      tier: CoinGeckoTier,
      signal: AbortSignal,
    ): Promise<CoinGeckoPoolHistoryRecord | null> => {
      let poolItem: WireRecord | null = null;
      const directPool = await this.fetchJson(
        `${rootUrl}${prefix}/networks/solana/pools/${encodedAddress}`,
        headers,
        signal,
      ).catch(() => null);

      const directPoolData = readWireRecord(directPool, "data");
      if (directPoolData) {
        poolItem = directPoolData;
      } else {
        const tokenPools = await this.fetchJson(
          `${rootUrl}${prefix}/networks/solana/tokens/${encodedAddress}/pools?page=1`,
          headers,
          signal,
        ).catch(() => null);
        const listField = readWireValue(tokenPools, "data");
        if (Array.isArray(listField) && listField.length > 0) {
          poolItem = listField[0] as WireRecord;
        }
      }

      const attrs = readWireRecord(poolItem, "attributes");
      if (!attrs) return null;
      const poolAddress = String(attrs.address ?? address);
      const poolName = String(attrs.name ?? "SOL / USDC");
      const [basePart, quotePart] = poolName.split("/").map((segment) => segment.trim());
      const volObj = (attrs.volume_usd as WireRecord | undefined) ?? {};

      const ohlcvEnvelope = await this.fetchJson(
        `${rootUrl}${prefix}/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/day?limit=30&currency=usd`,
        headers,
        signal,
      ).catch(() => null);

      const ohlcvAttrs = readWireRecord(readWireRecord(ohlcvEnvelope, "data"), "attributes");
      const rawCandles = ohlcvAttrs?.ohlcv_list;
      const dailyCloses = Array.isArray(rawCandles)
        ? rawCandles
            .map((candle) => (Array.isArray(candle) ? toFiniteNumber(candle[4], 0) : 0))
            .filter((closeValue) => closeValue > 0)
            .reverse()
        : [];

      return {
        poolAddress,
        poolName,
        baseSymbol: basePart || "TOKEN",
        quoteSymbol: quotePart || "USDC",
        reserveUsd: toFiniteNumber(attrs.reserve_in_usd, 0),
        volume24hUsd: toFiniteNumber(volObj.h24, 0),
        dailyCloses,
        sourceTier: tier,
      };
    };

    const execution = await this.policy.execute<CoinGeckoPoolHistoryRecord | null>({
      correlationId,
      operation: "coingecko.get_solana_pool_with_history",
      idempotent: true,
      executePrimary: async (signal) => {
        if (!hasKey) {
          throw new Error("COINGECKO_API_KEY unset; activating public GeckoTerminal fallback");
        }
        return await loadFromRoot(
          this.config.coingeckoBaseUrl,
          "/onchain",
          this.buildPrimaryHeaders(),
          this.config.coingeckoTier,
          signal,
        );
      },
      executeFallback: async (_reason, signal) => {
        return await loadFromRoot(this.config.geckoterminalBaseUrl, "", {}, "public_fallback", signal);
      },
    });

    if (!execution.ok) {
      throw execution.error;
    }

    if (execution.payload !== null) {
      this.writeCache(cacheKey, execution.payload);
    }
    return execution.payload;
  }

  /**
   * Fetch the last 48 hourly closes for one Solana pool, oldest first, for price speed and acceleration.
   * Takes poolAddress and correlationId. Returns closes (empty when the feed has none).
   */
  async getSolanaPoolHourlyCloses(poolAddress: string, correlationId: string): Promise<readonly number[]> {
    const cacheKey = `hourly:${this.config.coingeckoTier}:${poolAddress}`;
    const cached = this.readCache<readonly number[]>(cacheKey);
    if (cached !== null) return cached;

    const encodedPool = encodeURIComponent(poolAddress);
    const hasKey = this.config.coingeckoTier !== "public_fallback";
    const readCloses = (envelope: unknown): number[] => {
      const attrs = readWireRecord(readWireRecord(envelope, "data"), "attributes");
      const rawCandles = attrs?.ohlcv_list;
      if (!Array.isArray(rawCandles)) return [];
      return rawCandles
        .filter((candle): candle is unknown[] => Array.isArray(candle))
        .map((candle) => ({ stamp: toFiniteNumber(candle[0], 0), close: toFiniteNumber(candle[4], 0) }))
        .filter((candle) => candle.close > 0)
        .sort((left, right) => left.stamp - right.stamp)
        .map((candle) => candle.close);
    };

    const execution = await this.policy.execute<number[]>({
      correlationId,
      operation: "coingecko.get_solana_pool_hourly_closes",
      idempotent: true,
      executePrimary: async (signal) => {
        if (!hasKey) {
          throw new Error("COINGECKO_API_KEY unset; activating public GeckoTerminal fallback");
        }
        const envelope = await this.fetchJson(
          `${this.config.coingeckoBaseUrl}/onchain/networks/solana/pools/${encodedPool}/ohlcv/hour?aggregate=1&limit=48&currency=usd`,
          this.buildPrimaryHeaders(),
          signal,
        );
        return readCloses(envelope);
      },
      executeFallback: async (_reason, signal) => {
        const envelope = await this.fetchJson(
          `${this.config.geckoterminalBaseUrl}/networks/solana/pools/${encodedPool}/ohlcv/hour?aggregate=1&limit=48&currency=usd`,
          {},
          signal,
        );
        return readCloses(envelope);
      },
    });

    if (!execution.ok) {
      throw execution.error;
    }
    this.writeCache(cacheKey, execution.payload);
    return execution.payload;
  }

  /**
   * Query CoinGecko Analyst wallet balances and PnL for Solana when Pro tier is configured.
   * Falls back cleanly to an empty wallet summary so caller can merge Solana RPC balances + token prices.
   * Takes walletAddress and correlationId. Returns CoinGeckoWalletRecord.
   */
  async getSolanaWalletBalancesAndPnl(
    walletAddress: string,
    correlationId: string,
  ): Promise<CoinGeckoWalletRecord> {
    if (this.config.coingeckoTier !== "pro" || !this.config.coingeckoApiKey) {
      return {
        balances: [],
        realizedPnlUsd: null,
        unrealizedPnlUsd: null,
        sourceTier: this.config.coingeckoTier,
      };
    }

    const encoded = encodeURIComponent(walletAddress);
    const execution = await this.policy.execute<CoinGeckoWalletRecord>({
      correlationId,
      operation: "coingecko.get_wallet_balances_and_pnl",
      idempotent: true,
      executePrimary: async (signal) => {
        const headers = this.buildPrimaryHeaders();
        const base = this.config.coingeckoBaseUrl;
        const [balancesEnvelope, pnlEnvelope] = await Promise.all([
          this.fetchJson(`${base}/onchain/wallets/${encoded}/balances?networks=solana&sort=value_usd_desc`, headers, signal),
          this.fetchJson(`${base}/onchain/wallets/${encoded}/pnl?networks=solana`, headers, signal).catch(() => null),
        ]);

        const rawBalancesField = readWireValue(readWireRecord(readWireRecord(balancesEnvelope, "data"), "attributes"), "balances");
        const rawBalances = Array.isArray(rawBalancesField) ? (rawBalancesField as Array<WireRecord>) : [];

        const balances = rawBalances.slice(0, 50).map((item) => {
          const decimals = toFiniteNumber(item.decimals, 0);
          const rawAmount = toFiniteNumber(item.balance_raw, 0);
          const resolvedBalance = toNullableFiniteNumber(item.balance) ?? (decimals > 0 ? rawAmount / Math.pow(10, decimals) : rawAmount);
          return {
            mintAddress: String(item.contract_address ?? "So11111111111111111111111111111111111111112"),
            symbol: String(item.symbol ?? "SPL"),
            name: String(item.name ?? "Solana Token"),
            balance: resolvedBalance,
            priceUsd: toNullableFiniteNumber(item.price_usd),
            valueUsd: toNullableFiniteNumber(item.value_usd),
          };
        });

        const pnlAttrs = readWireRecord(readWireRecord(pnlEnvelope, "data"), "attributes") ?? {};

        return {
          balances,
          realizedPnlUsd: toNullableFiniteNumber(pnlAttrs.total_realized_pnl_usd),
          unrealizedPnlUsd: toNullableFiniteNumber(pnlAttrs.total_unrealized_pnl_usd),
          sourceTier: "pro",
        };
      },
      executeFallback: async () => ({
        balances: [],
        realizedPnlUsd: null,
        unrealizedPnlUsd: null,
        sourceTier: "public_fallback",
      }),
    });

    if (!execution.ok) {
      throw execution.error;
    }

    return execution.payload;
  }

  /**
   * Fetch live USD prices and 24h % change for native SOL and up to 25 SPL mint addresses.
   * Works on Pro, Demo, and keyless CoinGecko public API.
   * Takes array of Solana mint addresses and correlationId. Returns price map keyed by address/solana.
   */
  async getSolanaTokenPricesUsd(
    mintAddresses: readonly string[],
    correlationId: string,
  ): Promise<Readonly<Record<string, { readonly usd: number; readonly change24hPct: number | null }>>> {
    const cappedMints = mintAddresses.slice(0, 25);
    const execution = await this.policy.execute<Record<string, { readonly usd: number; readonly change24hPct: number | null }>>({
      correlationId,
      operation: "coingecko.get_solana_token_prices",
      idempotent: true,
      executePrimary: async (signal) => {
        const headers = this.buildPrimaryHeaders();
        const base = this.config.coingeckoBaseUrl;
        const resultMap: Record<string, { readonly usd: number; readonly change24hPct: number | null }> = {};

        const solQuote = (await this.fetchJson(
          `${base}/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true`,
          headers,
          signal,
        )) as Record<string, Record<string, unknown>>;

        if (solQuote?.solana) {
          resultMap.solana = {
            usd: toFiniteNumber(solQuote.solana.usd, 0),
            change24hPct: toNullableFiniteNumber(solQuote.solana.usd_24h_change),
          };
        }

        if (cappedMints.length > 0 && this.config.coingeckoTier !== "public_fallback") {
          const joined = cappedMints.map((mint) => encodeURIComponent(mint)).join(",");
          const tokenQuotes = (await this.fetchJson(
            `${base}/simple/token_price/solana?contract_addresses=${joined}&vs_currencies=usd&include_24hr_change=true`,
            headers,
            signal,
          ).catch(() => ({}))) as Record<string, Record<string, unknown>>;

          for (const [mint, entry] of Object.entries(tokenQuotes)) {
            resultMap[mint] = {
              usd: toFiniteNumber(entry.usd, 0),
              change24hPct: toNullableFiniteNumber(entry.usd_24h_change),
            };
          }
        } else if (cappedMints.length > 0) {
          const joined = cappedMints.map((mint) => encodeURIComponent(mint)).join(",");
          const gtQuotes = await this.fetchJson(
            `${this.config.geckoterminalBaseUrl}/simple/networks/solana/token_price/${joined}`,
            {},
            signal,
          ).catch(() => null);
          const gtAttrs = readWireRecord(readWireRecord(gtQuotes, "data"), "attributes");
          const prices = (gtAttrs?.token_prices as Record<string, string> | undefined) ?? {};
          for (const [mint, rawPrice] of Object.entries(prices)) {
            resultMap[mint] = {
              usd: toFiniteNumber(rawPrice, 0),
              change24hPct: null,
            };
          }
        }

        return resultMap;
      },
      executeFallback: async (_reason, signal) => {
        const resultMap: Record<string, { readonly usd: number; readonly change24hPct: number | null }> = {};
        const solQuote = (await this.fetchJson(
          "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true",
          {},
          signal,
        ).catch(() => null)) as Record<string, Record<string, unknown>> | null;
        if (solQuote?.solana) {
          resultMap.solana = {
            usd: toFiniteNumber(solQuote.solana.usd, 0),
            change24hPct: toNullableFiniteNumber(solQuote.solana.usd_24h_change),
          };
        }
        return resultMap;
      },
    });

    if (!execution.ok) {
      throw execution.error;
    }
    return execution.payload;
  }

  /**
   * List supported Real World Assets (tokenized stocks, ETFs, commodities) via CoinGecko RWA markets.
   * Available on Pro and Demo; falls back cleanly to typed empty list if keyless rate-limits.
   * Takes correlationId. Returns array of CoinGeckoRwaRecord and source tier.
   */
  async listRwaMarkets(correlationId: string): Promise<{
    readonly items: readonly CoinGeckoRwaRecord[];
    readonly sourceTier: CoinGeckoTier;
  }> {
    const cacheKey = `rwas:${this.config.coingeckoTier}`;
    const cached = this.readCache<{ readonly items: readonly CoinGeckoRwaRecord[]; readonly sourceTier: CoinGeckoTier }>(cacheKey);
    if (cached) return cached;

    const execution = await this.policy.execute<{
      readonly items: readonly CoinGeckoRwaRecord[];
      readonly sourceTier: CoinGeckoTier;
    }>({
      correlationId,
      operation: "coingecko.list_rwa_markets",
      idempotent: true,
      executePrimary: async (signal) => {
        const base = this.config.coingeckoBaseUrl;
        const headers = this.buildPrimaryHeaders();
        const rawPayload = (await this.fetchJson(
          `${base}/rwas/markets?vs_currency=usd&per_page=10&page=1`,
          headers,
          signal,
        )) as unknown[];
        const rows = Array.isArray(rawPayload) ? rawPayload : [];
        const items = rows.slice(0, 10).map((row) => {
          const item = row as Record<string, unknown>;
          return {
            id: String(item.id ?? "rwa"),
            symbol: String(item.symbol ?? "RWA").toUpperCase(),
            name: String(item.name ?? "Real World Asset"),
            assetType: String(item.asset_type ?? "stock"),
            priceUsd: toFiniteNumber(item.current_price, 0),
            priceChange24hPct: toFiniteNumber(item.price_change_percentage_24h, 0),
            volume24hUsd: toFiniteNumber(item.total_volume, 0),
          };
        });
        return { items, sourceTier: this.config.coingeckoTier };
      },
      executeFallback: async (_reason, signal) => {
        const rawPayload = (await this.fetchJson(
          "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=tokenized-stock&per_page=8&page=1",
          {},
          signal,
        ).catch(() => [])) as unknown[];
        const rows = Array.isArray(rawPayload) ? rawPayload : [];
        const items = rows.slice(0, 8).map((row) => {
          const item = row as Record<string, unknown>;
          return {
            id: String(item.id ?? "rwa"),
            symbol: String(item.symbol ?? "RWA").toUpperCase(),
            name: String(item.name ?? "Tokenized Asset"),
            assetType: "tokenized-stock",
            priceUsd: toFiniteNumber(item.current_price, 0),
            priceChange24hPct: toFiniteNumber(item.price_change_percentage_24h, 0),
            volume24hUsd: toFiniteNumber(item.total_volume, 0),
          };
        });
        return { items, sourceTier: "public_fallback" };
      },
    });

    if (!execution.ok) {
      throw execution.error;
    }

    this.writeCache(cacheKey, execution.payload);
    return execution.payload;
  }

  /**
   * Search Solana DEX pools and tokens by token name, ticker, or address via CoinGecko onchain search.
   * Falls back cleanly to public GeckoTerminal search when COINGECKO_API_KEY is unset.
   * Takes search query string and correlationId. Returns bounded array of CoinGeckoSearchPoolHit.
   */
  async searchSolanaPools(
    queryText: string,
    correlationId: string,
  ): Promise<{ readonly hits: readonly CoinGeckoSearchPoolHit[]; readonly sourceTier: CoinGeckoTier }> {
    const cacheKey = `search:${this.config.coingeckoTier}:${queryText.toLowerCase()}`;
    const cached = this.readCache<{ readonly hits: readonly CoinGeckoSearchPoolHit[]; readonly sourceTier: CoinGeckoTier }>(cacheKey);
    if (cached) return cached;

    const encodedQuery = encodeURIComponent(queryText);
    const hasKey = this.config.coingeckoTier !== "public_fallback";

    const parseHits = (envelope: unknown, tier: CoinGeckoTier) => ({ hits: parsePoolHits(envelope, 6), sourceTier: tier });

    const execution = await this.policy.execute<{ readonly hits: readonly CoinGeckoSearchPoolHit[]; readonly sourceTier: CoinGeckoTier }>({
      correlationId,
      operation: "coingecko.search_solana_pools",
      idempotent: true,
      executePrimary: async (signal) => {
        if (!hasKey) {
          throw new Error("COINGECKO_API_KEY unset; using public GeckoTerminal pool search");
        }
        const envelope = await this.fetchJson(
          `${this.config.coingeckoBaseUrl}/onchain/search/pools?query=${encodedQuery}&network=solana&include=base_token,quote_token,dex&page=1`,
          this.buildPrimaryHeaders(),
          signal,
        );
        return parseHits(envelope, this.config.coingeckoTier);
      },
      executeFallback: async (_reason, signal) => {
        const envelope = await this.fetchJson(
          `${this.config.geckoterminalBaseUrl}/search/pools?query=${encodedQuery}&network=solana&include=base_token,quote_token,dex&page=1`,
          {},
          signal,
        );
        return parseHits(envelope, "public_fallback");
      },
    });

    if (!execution.ok) {
      throw execution.error;
    }

    this.writeCache(cacheKey, execution.payload);
    return execution.payload;
  }

  /**
   * List Solana tokens people can browse: trending pools right now, or the busiest pools by 24h volume.
   * Uses the CoinGecko on-chain API with a key and the keyless GeckoTerminal feed without one.
   * Takes the list kind and correlationId. Returns up to 24 hits, one per token, skipping SOL and dollar stablecoins.
   */
  async browseSolanaPools(
    kind: "trending" | "top",
    correlationId: string,
  ): Promise<{ readonly hits: readonly CoinGeckoSearchPoolHit[]; readonly sourceTier: CoinGeckoTier }> {
    const cacheKey = `browse:${this.config.coingeckoTier}:${kind}`;
    const cached = this.readCache<{ readonly hits: readonly CoinGeckoSearchPoolHit[]; readonly sourceTier: CoinGeckoTier }>(cacheKey);
    if (cached) return cached;

    const hasKey = this.config.coingeckoTier !== "public_fallback";
    const path =
      kind === "trending"
        ? "/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1"
        : "/networks/solana/pools?include=base_token,quote_token,dex&page=1&sort=h24_volume_usd_desc";
    const plainBases = new Set([
      "So11111111111111111111111111111111111111112",
      "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
    ]);

    const execution = await this.policy.execute<{ readonly hits: readonly CoinGeckoSearchPoolHit[]; readonly sourceTier: CoinGeckoTier }>({
      correlationId,
      operation: `coingecko.browse_solana_pools.${kind}`,
      idempotent: true,
      executePrimary: async (signal) => {
        if (!hasKey) {
          throw new Error("COINGECKO_API_KEY unset; using public GeckoTerminal pool lists");
        }
        const envelope = await this.fetchJson(`${this.config.coingeckoBaseUrl}/onchain${path}`, this.buildPrimaryHeaders(), signal);
        return { hits: parsePoolHits(envelope, 24, plainBases), sourceTier: this.config.coingeckoTier };
      },
      executeFallback: async (_reason, signal) => {
        const envelope = await this.fetchJson(`${this.config.geckoterminalBaseUrl}${path}`, {}, signal);
        return { hits: parsePoolHits(envelope, 24, plainBases), sourceTier: "public_fallback" as CoinGeckoTier };
      },
    });

    if (!execution.ok) {
      throw execution.error;
    }

    this.writeCache(cacheKey, execution.payload);
    return execution.payload;
  }

  /**
   * Fetch live USDC-to-fiat conversion rates from CoinGecko /simple/price for Pay-Any-Token settlement.
   * Returns USD value per 1 unit of EUR, GBP, CAD, AUD, MYR, NGN, and PHP.
   * Takes correlationId. Returns CoinGeckoFiatRatesRecord.
   */
  async getUsdcFiatRates(correlationId: string): Promise<CoinGeckoFiatRatesRecord> {
    const cacheKey = `fiat:${this.config.coingeckoTier}`;
    const cached = this.readCache<CoinGeckoFiatRatesRecord>(cacheKey);
    if (cached) return cached;

    const currencies = ["eur", "gbp", "cad", "aud", "myr", "ngn", "php"];
    const queryUrl = `/simple/price?ids=usd-coin&vs_currencies=usd,${currencies.join(",")}`;

    const parseRates = (rawQuote: unknown, tier: CoinGeckoTier): CoinGeckoFiatRatesRecord => {
      const usdc = readWireRecord(rawQuote, "usd-coin") ?? {};
      const usdPerUsdc = toFiniteNumber(usdc.usd, 1);
      const usdPerFiatUnit: Record<string, number> = {};
      for (const code of currencies) {
        const fiatPerUsdc = toFiniteNumber(usdc[code], 0);
        if (fiatPerUsdc > 0) {
          usdPerFiatUnit[code.toUpperCase()] = Number((usdPerUsdc / fiatPerUsdc).toFixed(6));
        }
      }
      return { usdPerFiatUnit, sourceTier: tier };
    };

    const execution = await this.policy.execute<CoinGeckoFiatRatesRecord>({
      correlationId,
      operation: "coingecko.get_usdc_fiat_rates",
      idempotent: true,
      executePrimary: async (signal) => {
        const quote = await this.fetchJson(
          `${this.config.coingeckoBaseUrl}${queryUrl}`,
          this.buildPrimaryHeaders(),
          signal,
        );
        return parseRates(quote, this.config.coingeckoTier);
      },
      executeFallback: async (_reason, signal) => {
        const quote = await this.fetchJson(
          `https://api.coingecko.com/api/v3${queryUrl}`,
          {},
          signal,
        );
        return parseRates(quote, "public_fallback");
      },
    });

    if (!execution.ok) {
      throw execution.error;
    }

    this.writeCache(cacheKey, execution.payload);
    return execution.payload;
  }
}
