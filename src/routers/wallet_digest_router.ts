/**
 * Transport router for Solana wallet digests.
 * Parse, call WalletDigestService, shape HTTP Response.
 */

import type { StructuredLogger } from "../core/logging.ts";
import { resolveCorrelationId } from "../middleware/correlation_middleware.ts";
import { mapErrorToResponse } from "../middleware/error_handler_middleware.ts";
import type { FixedWindowRateLimiter } from "../middleware/rate_limit_middleware.ts";
import { buildSecurityHeaders } from "../middleware/security_headers_middleware.ts";
import { parseWalletDigestInput } from "../schemas/wallet_digest_schema.ts";
import type { WalletDigestService } from "../services/wallet_digest_service.ts";

export class WalletDigestRouter {
  private readonly service: WalletDigestService;
  private readonly rateLimiter: FixedWindowRateLimiter;
  private readonly logger: StructuredLogger;

  constructor(
    service: WalletDigestService,
    rateLimiter: FixedWindowRateLimiter,
    logger: StructuredLogger,
  ) {
    this.service = service;
    this.rateLimiter = rateLimiter;
    this.logger = logger;
  }

  /**
   * Handle GET /api/solana/wallet-digest.
   * Takes Fetch Request. Returns JSON Response with WalletDigest or mapped DomainError.
   */
  async getWalletDigest(request: Request): Promise<Response> {
    const correlationId = resolveCorrelationId(request.headers);
    const operation = "router.get_wallet_digest";
    try {
      const principalKey = this.rateLimiter.resolvePrincipalKey(request);
      this.rateLimiter.assertAllowed(principalKey, correlationId, operation);

      const url = new URL(request.url);
      const rawQuery = Object.fromEntries(url.searchParams.entries());
      const validated = parseWalletDigestInput(rawQuery, correlationId);
      const digest = await this.service.buildWalletDigest(validated, correlationId);

      return new Response(JSON.stringify({ digest }), {
        status: 200,
        headers: buildSecurityHeaders({ correlationId }),
      });
    } catch (caught) {
      return mapErrorToResponse(caught, correlationId, operation, this.logger);
    }
  }
}
