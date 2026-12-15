/**
 * Transport router for Solana LP Reality Check and CoinGecko RWA market comparisons.
 * Parse, call PoolSimulationService, shape HTTP Response.
 */

import type { StructuredLogger } from "../core/logging.ts";
import { resolveCorrelationId } from "../middleware/correlation_middleware.ts";
import { mapErrorToResponse } from "../middleware/error_handler_middleware.ts";
import type { FixedWindowRateLimiter } from "../middleware/rate_limit_middleware.ts";
import { buildSecurityHeaders } from "../middleware/security_headers_middleware.ts";
import { parsePoolCheckInput } from "../schemas/pool_simulation_schema.ts";
import type { PoolSimulationService } from "../services/pool_simulation_service.ts";

export class PoolSimulationRouter {
  private readonly service: PoolSimulationService;
  private readonly rateLimiter: FixedWindowRateLimiter;
  private readonly logger: StructuredLogger;

  constructor(
    service: PoolSimulationService,
    rateLimiter: FixedWindowRateLimiter,
    logger: StructuredLogger,
  ) {
    this.service = service;
    this.rateLimiter = rateLimiter;
    this.logger = logger;
  }

  /**
   * Handle GET /api/solana/pool-check.
   * Takes Fetch Request. Returns JSON Response with PoolSimulationModel or mapped DomainError.
   */
  async getPoolCheck(request: Request): Promise<Response> {
    const correlationId = resolveCorrelationId(request.headers);
    const operation = "router.get_pool_check";
    try {
      const principalKey = this.rateLimiter.resolvePrincipalKey(request);
      this.rateLimiter.assertAllowed(principalKey, correlationId, operation);

      const url = new URL(request.url);
      const rawQuery = Object.fromEntries(url.searchParams.entries());
      const validated = parsePoolCheckInput(rawQuery, correlationId);
      const simulation = await this.service.simulatePoolReality(validated, correlationId);

      return new Response(JSON.stringify({ simulation }), {
        status: 200,
        headers: buildSecurityHeaders({ correlationId }),
      });
    } catch (caught) {
      return mapErrorToResponse(caught, correlationId, operation, this.logger);
    }
  }

  /**
   * Handle GET /api/solana/rwa-markets.
   * Takes Fetch Request. Returns JSON Response with RWA comparison items.
   */
  async getRwaMarkets(request: Request): Promise<Response> {
    const correlationId = resolveCorrelationId(request.headers);
    const operation = "router.get_rwa_markets";
    try {
      const principalKey = this.rateLimiter.resolvePrincipalKey(request);
      this.rateLimiter.assertAllowed(principalKey, correlationId, operation);

      const rwaList = await this.service.listRwaComparison(correlationId);
      return new Response(JSON.stringify(rwaList), {
        status: 200,
        headers: buildSecurityHeaders({ correlationId }),
      });
    } catch (caught) {
      return mapErrorToResponse(caught, correlationId, operation, this.logger);
    }
  }

  /**
   * Handle GET /api/solana/fiat-rates.
   * Takes Fetch Request. Returns live CoinGecko USDC-to-fiat FX rates.
   */
  async getFiatRates(request: Request): Promise<Response> {
    const correlationId = resolveCorrelationId(request.headers);
    const operation = "router.get_fiat_rates";
    try {
      const principalKey = this.rateLimiter.resolvePrincipalKey(request);
      this.rateLimiter.assertAllowed(principalKey, correlationId, operation);

      const rates = await this.service.getLiveFiatRates(correlationId);
      return new Response(JSON.stringify(rates), {
        status: 200,
        headers: buildSecurityHeaders({ correlationId }),
      });
    } catch (caught) {
      return mapErrorToResponse(caught, correlationId, operation, this.logger);
    }
  }
}
