/**
 * Centralized configuration and environment-driven feature flags.
 * Every feature flag is declared here with type, default, date added, and removal condition.
 * No other module reads process.env directly for feature flags or outbound configuration.
 */

export type CoinGeckoTier = "pro" | "demo" | "public_fallback";

export interface FeatureFlagMetadata {
  readonly name: string;
  readonly enabled: boolean;
  readonly defaultEnabled: boolean;
  readonly description: string;
  readonly addedOn: string;
  readonly removalCondition: string;
}

export interface AppConfig {
  readonly nodeEnv: string;
  readonly isServerless: boolean;
  /** Postgres URL (Neon or any Postgres). Empty means JSON file storage. */
  readonly databaseUrl: string;
  readonly coingeckoApiKey: string;
  readonly coingeckoTier: CoinGeckoTier;
  readonly coingeckoBaseUrl: string;
  readonly geckoterminalBaseUrl: string;
  readonly solanaRpcUrl: string;
  readonly solanaCluster: "mainnet-beta" | "devnet" | "testnet";
  readonly outboundTimeoutMs: number;
  readonly rateLimitWindowMs: number;
  readonly rateLimitMaxRequests: number;
  readonly featureFlags: {
    readonly feature_solana_live_enrichment: boolean;
    readonly feature_solana_blinks: boolean;
    readonly feature_rwa_hedging: boolean;
  };
  readonly flagDefinitions: readonly FeatureFlagMetadata[];
}

function parseBooleanFlag(rawInput: string | undefined, defaultValue: boolean): boolean {
  if (rawInput === undefined) return defaultValue;
  const normalized = rawInput.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  return defaultValue;
}

function resolveCoinGeckoTier(rawTier: string | undefined, apiKey: string): CoinGeckoTier {
  const normalized = (rawTier ?? "").trim().toLowerCase();
  if (normalized === "pro" && apiKey.length > 0) return "pro";
  if (normalized === "demo" && apiKey.length > 0) return "demo";
  // A key with no tier set is treated as the free Demo key, which is what most builders have.
  // Set COINGECKO_API_TIER=pro for a paid or Analyst key.
  if (apiKey.length > 0) return "demo";
  return "public_fallback";
}

function resolveSolanaCluster(rawCluster: string | undefined): "mainnet-beta" | "devnet" | "testnet" {
  const normalized = (rawCluster ?? "").trim().toLowerCase();
  if (normalized === "devnet") return "devnet";
  if (normalized === "testnet") return "testnet";
  return "mainnet-beta";
}

function parseBoundedInt(rawInput: string | undefined, defaultValue: number, min: number, max: number): number {
  if (!rawInput) return defaultValue;
  const parsed = Number.parseInt(rawInput.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return defaultValue;
  return parsed;
}

/**
 * Build an immutable AppConfig from environment variables.
 * Takes an optional environment map (defaults to process.env). Returns validated AppConfig.
 * Never throws on missing optional hackathon keys; falls back to safe bounded defaults.
 */
export function loadConfig(envSource: Record<string, string | undefined> = process.env): AppConfig {
  const coingeckoApiKey = (envSource.COINGECKO_API_KEY ?? "").trim();
  const coingeckoTier = resolveCoinGeckoTier(envSource.COINGECKO_API_TIER, coingeckoApiKey);
  const coingeckoBaseUrl =
    coingeckoTier === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";

  const featureSolanaLiveEnrichment = parseBooleanFlag(envSource.FEATURE_SOLANA_LIVE_ENRICHMENT, true);
  const featureSolanaBlinks = parseBooleanFlag(envSource.FEATURE_SOLANA_BLINKS, true);
  const featureRwaHedging = parseBooleanFlag(envSource.FEATURE_RWA_HEDGING, true);

  const flagDefinitions: readonly FeatureFlagMetadata[] = [
    {
      name: "FEATURE_SOLANA_LIVE_ENRICHMENT",
      enabled: featureSolanaLiveEnrichment,
      defaultEnabled: true,
      description: "Enrich Solana consumer simulations with live CoinGecko and Solana RPC market inputs.",
      addedOn: "2026-12-15",
      removalCondition: "Remove after Consumer track release stabilizes post-hackathon (2027-01-15).",
    },
    {
      name: "FEATURE_SOLANA_BLINKS",
      enabled: featureSolanaBlinks,
      defaultEnabled: true,
      description: "Expose Solana Actions / Blinks endpoints for shareable pre-swap safety checks.",
      addedOn: "2026-12-15",
      removalCondition: "Remove once Solana Actions endpoints are permanent core routes (2027-01-15).",
    },
    {
      name: "FEATURE_RWA_HEDGING",
      enabled: featureRwaHedging,
      defaultEnabled: true,
      description: "Enable CoinGecko RWA and tokenized stock comparison feeds inside the RWA workbench.",
      addedOn: "2026-12-15",
      removalCondition: "Remove once RWA feed reaches stable production SLA (2027-01-15).",
    },
  ];

  return {
    nodeEnv: (envSource.NODE_ENV ?? "development").trim(),
    isServerless: Boolean(envSource.VERCEL),
    databaseUrl: (envSource.DATABASE_URL ?? "").trim(),
    coingeckoApiKey,
    coingeckoTier,
    coingeckoBaseUrl,
    geckoterminalBaseUrl: "https://api.geckoterminal.com/api/v2",
    solanaRpcUrl: (envSource.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com").trim(),
    solanaCluster: resolveSolanaCluster(envSource.SOLANA_CLUSTER),
    outboundTimeoutMs: parseBoundedInt(envSource.OUTBOUND_TIMEOUT_MS, 7000, 1000, 30000),
    rateLimitWindowMs: parseBoundedInt(envSource.RATE_LIMIT_WINDOW_MS, 60000, 5000, 3600000),
    rateLimitMaxRequests: parseBoundedInt(envSource.RATE_LIMIT_MAX_REQUESTS, 60, 5, 2000),
    featureFlags: {
      feature_solana_live_enrichment: featureSolanaLiveEnrichment,
      feature_solana_blinks: featureSolanaBlinks,
      feature_rwa_hedging: featureRwaHedging,
    },
    flagDefinitions,
  };
}
