/**
 * Composition root wiring configuration, resilience policies, CRUDs, services,
 * middleware, and transport routers.
 */

import { loadConfig, type AppConfig } from "./config.ts";
import { StructuredLogger } from "./logging.ts";
import { OutboundDependencyPolicy } from "./resilience.ts";
import { AuditTrail } from "./security.ts";
import { CoinGeckoMarketCrud, type FetchLike } from "../crud/coingecko_market_crud.ts";
import { SolanaRpcCrud } from "../crud/solana_rpc_crud.ts";
import { WalletSnapshotCrud } from "../crud/wallet_snapshot_crud.ts";
import { FixedWindowRateLimiter } from "../middleware/rate_limit_middleware.ts";
import { BlinkActionService } from "../services/blink_action_service.ts";
import { PoolSimulationService } from "../services/pool_simulation_service.ts";
import { TokenSafetyService } from "../services/token_safety_service.ts";
import { WalletDigestService } from "../services/wallet_digest_service.ts";
import { BlinkActionRouter } from "../routers/blink_action_router.ts";
import { PoolSimulationRouter } from "../routers/pool_simulation_router.ts";
import { TokenSafetyRouter } from "../routers/token_safety_router.ts";
import { WalletDigestRouter } from "../routers/wallet_digest_router.ts";

export interface AppContainer {
  readonly config: AppConfig;
  readonly logger: StructuredLogger;
  readonly coingeckoPolicy: OutboundDependencyPolicy;
  readonly solanaRpcPolicy: OutboundDependencyPolicy;
  readonly tokenSafetyService: TokenSafetyService;
  readonly poolSimulationService: PoolSimulationService;
  readonly walletDigestService: WalletDigestService;
  readonly blinkActionService: BlinkActionService;
  readonly rateLimiter: FixedWindowRateLimiter;
  readonly tokenSafetyRouter: TokenSafetyRouter;
  readonly poolSimulationRouter: PoolSimulationRouter;
  readonly walletDigestRouter: WalletDigestRouter;
  readonly blinkActionRouter: BlinkActionRouter;
}

/**
 * Construct an isolated dependency container for runtime or tests.
 * Takes optional environment overrides, fetch implementation, and snapshot directory.
 * Returns AppContainer with all five layers wired.
 */
export function buildAppContainer(options?: {
  readonly env?: Record<string, string | undefined>;
  readonly fetchFn?: FetchLike;
  readonly snapshotBaseDir?: string;
}): AppContainer {
  const config = loadConfig(options?.env);
  const logger = new StructuredLogger();

  for (const flagItem of config.flagDefinitions) {
    logger.logInfo("startup", "config.flag_state", `Feature flag ${flagItem.name}=${flagItem.enabled}`, {
      flag: flagItem.name,
      enabled: flagItem.enabled,
      addedOn: flagItem.addedOn,
    });
  }

  const coingeckoPolicy = new OutboundDependencyPolicy(
    {
      dependencyName: "CoinGecko API",
      timeoutMs: config.outboundTimeoutMs,
      failureThreshold: 4,
      resetWindowMs: 20_000,
      halfOpenProbeLimit: 1,
      maxConcurrent: 8,
      maxRetries: 2,
      baseBackoffMs: 120,
    },
    logger,
  );

  const solanaRpcPolicy = new OutboundDependencyPolicy(
    {
      dependencyName: "Solana RPC",
      timeoutMs: config.outboundTimeoutMs,
      failureThreshold: 4,
      resetWindowMs: 15_000,
      halfOpenProbeLimit: 1,
      maxConcurrent: 8,
      maxRetries: 1,
      baseBackoffMs: 100,
    },
    logger,
  );

  const auditTrail = new AuditTrail(logger);
  const rateLimiter = new FixedWindowRateLimiter(
    config.rateLimitWindowMs,
    config.rateLimitMaxRequests,
  );

  const marketCrud = new CoinGeckoMarketCrud(config, coingeckoPolicy, options?.fetchFn);
  const rpcCrud = new SolanaRpcCrud(config, solanaRpcPolicy, options?.fetchFn);
  const snapshotCrud = new WalletSnapshotCrud(
    options?.snapshotBaseDir,
    config.isServerless,
    options?.snapshotBaseDir ? "" : config.databaseUrl,
  );

  const tokenSafetyService = new TokenSafetyService(config, marketCrud, rpcCrud);
  const poolSimulationService = new PoolSimulationService(config, marketCrud);
  const walletDigestService = new WalletDigestService(config, marketCrud, rpcCrud);
  const blinkActionService = new BlinkActionService(
    config,
    marketCrud,
    rpcCrud,
    snapshotCrud,
    auditTrail,
  );

  return {
    config,
    logger,
    coingeckoPolicy,
    solanaRpcPolicy,
    tokenSafetyService,
    poolSimulationService,
    walletDigestService,
    blinkActionService,
    rateLimiter,
    tokenSafetyRouter: new TokenSafetyRouter(tokenSafetyService, rateLimiter, logger),
    poolSimulationRouter: new PoolSimulationRouter(poolSimulationService, rateLimiter, logger),
    walletDigestRouter: new WalletDigestRouter(walletDigestService, rateLimiter, logger),
    blinkActionRouter: new BlinkActionRouter(blinkActionService, rateLimiter, logger),
  };
}

let cachedDefaultContainer: AppContainer | null = null;

/**
 * Retrieve the runtime AppContainer lazily instantiated inside the composition root.
 * Returns AppContainer.
 */
export function getAppContainer(): AppContainer {
  if (!cachedDefaultContainer) {
    cachedDefaultContainer = buildAppContainer();
  }
  return cachedDefaultContainer;
}
