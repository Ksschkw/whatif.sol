/**
 * Transport router for pre-swap Solana token safety checks.
 * Parse, call TokenSafetyService, shape HTTP Response.
 */

import type { StructuredLogger } from "../core/logging.ts";
import { resolveCorrelationId } from "../middleware/correlation_middleware.ts";
import { mapErrorToResponse } from "../middleware/error_handler_middleware.ts";
import type { FixedWindowRateLimiter } from "../middleware/rate_limit_middleware.ts";
import { buildSecurityHeaders } from "../middleware/security_headers_middleware.ts";
import { parseTokenCheckInput, parseTokenSearchInput } from "../schemas/token_safety_schema.ts";
import type { TokenSafetyService } from "../services/token_safety_service.ts";

export class TokenSafetyRouter {
  private readonly service: TokenSafetyService;
  private readonly rateLimiter: FixedWindowRateLimiter;
  private readonly logger: StructuredLogger;

  constructor(
    service: TokenSafetyService,
    rateLimiter: FixedWindowRateLimiter,
    logger: StructuredLogger,
  ) {
    this.service = service;
    this.rateLimiter = rateLimiter;
    this.logger = logger;
  }

  /**
   * Handle GET /api/solana/token-check.
   * Takes Fetch Request. Returns JSON Response with TokenSafetyAssessment or mapped DomainError.
   */
  async getTokenCheck(request: Request): Promise<Response> {
    const correlationId = resolveCorrelationId(request.headers);
    const operation = "router.get_token_check";
    try {
      const principalKey = this.rateLimiter.resolvePrincipalKey(request);
      this.rateLimiter.assertAllowed(principalKey, correlationId, operation);

      const url = new URL(request.url);
      const rawQuery = Object.fromEntries(url.searchParams.entries());
      const validated = parseTokenCheckInput(rawQuery, correlationId);
      const assessment = await this.service.assessTokenSafety(validated, correlationId);

      return new Response(JSON.stringify({ assessment }), {
        status: 200,
        headers: buildSecurityHeaders({ correlationId }),
      });
    } catch (caught) {
      return mapErrorToResponse(caught, correlationId, operation, this.logger);
    }
  }

  /**
   * Handle GET /api/solana/token-search.
   * Takes Fetch Request. Returns matching Solana token/pool hits or mapped DomainError.
   */
  async getTokenSearch(request: Request): Promise<Response> {
    const correlationId = resolveCorrelationId(request.headers);
    const operation = "router.get_token_search";
    try {
      const principalKey = this.rateLimiter.resolvePrincipalKey(request);
      this.rateLimiter.assertAllowed(principalKey, correlationId, operation);

      const url = new URL(request.url);
      const rawQuery = Object.fromEntries(url.searchParams.entries());
      const validated = parseTokenSearchInput(rawQuery, correlationId);
      const payload = await this.service.searchSolanaTokens(validated, correlationId);

      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: buildSecurityHeaders({ correlationId }),
      });
    } catch (caught) {
      return mapErrorToResponse(caught, correlationId, operation, this.logger);
    }
  }

  /**
   * Handle GET /api/solana/token-browse?list=trending|top.
   * Takes Fetch Request. Returns a list of Solana tokens to pick from, or mapped DomainError.
   */
  async getTokenBrowse(request: Request): Promise<Response> {
    const correlationId = resolveCorrelationId(request.headers);
    const operation = "router.get_token_browse";
    try {
      const principalKey = this.rateLimiter.resolvePrincipalKey(request);
      this.rateLimiter.assertAllowed(principalKey, correlationId, operation);

      const list = new URL(request.url).searchParams.get("list") === "top" ? "top" : "trending";
      const payload = await this.service.browseSolanaTokens(list, correlationId);

      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: buildSecurityHeaders({ correlationId }),
      });
    } catch (caught) {
      return mapErrorToResponse(caught, correlationId, operation, this.logger);
    }
  }
}
