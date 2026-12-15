/**
 * Transport router for Solana Actions (Blinks) discovery, GET metadata, and POST transaction payloads.
 * Parse, call BlinkActionService, shape HTTP Response with Actions CORS headers.
 */

import { ValidationError } from "../core/errors.ts";
import type { StructuredLogger } from "../core/logging.ts";
import { resolveCorrelationId } from "../middleware/correlation_middleware.ts";
import { mapErrorToResponse } from "../middleware/error_handler_middleware.ts";
import type { FixedWindowRateLimiter } from "../middleware/rate_limit_middleware.ts";
import { buildSecurityHeaders } from "../middleware/security_headers_middleware.ts";
import { parseBlinkGetQuery, parseBlinkPostInput } from "../schemas/blink_action_schema.ts";
import type { BlinkActionService } from "../services/blink_action_service.ts";

export class BlinkActionRouter {
  private readonly service: BlinkActionService;
  private readonly rateLimiter: FixedWindowRateLimiter;
  private readonly logger: StructuredLogger;

  constructor(
    service: BlinkActionService,
    rateLimiter: FixedWindowRateLimiter,
    logger: StructuredLogger,
  ) {
    this.service = service;
    this.rateLimiter = rateLimiter;
    this.logger = logger;
  }

  /**
   * Handle OPTIONS preflight for Solana Actions / Blinks clients.
   * Takes Fetch Request. Returns 204 Response with Actions CORS headers.
   */
  optionsBlink(request: Request): Response {
    const correlationId = resolveCorrelationId(request.headers);
    return new Response(null, {
      status: 204,
      headers: buildSecurityHeaders({ correlationId, allowActionsCors: true }),
    });
  }

  /**
   * Handle GET /api/actions/token-check.
   * Takes Fetch Request. Returns BlinkActionMetadata JSON with Solana Actions headers.
   */
  async getBlink(request: Request): Promise<Response> {
    const correlationId = resolveCorrelationId(request.headers);
    const operation = "router.get_blink";
    try {
      const principalKey = this.rateLimiter.resolvePrincipalKey(request);
      this.rateLimiter.assertAllowed(principalKey, correlationId, operation);

      const url = new URL(request.url);
      const rawQuery = Object.fromEntries(url.searchParams.entries());
      const validated = parseBlinkGetQuery(rawQuery, correlationId);
      const metadata = await this.service.getBlinkMetadata(validated, url.origin, correlationId);

      return new Response(JSON.stringify(metadata), {
        status: 200,
        headers: buildSecurityHeaders({ correlationId, allowActionsCors: true }),
      });
    } catch (caught) {
      return mapErrorToResponse(caught, correlationId, operation, this.logger, true);
    }
  }

  /**
   * Handle POST /api/actions/token-check.
   * Takes Fetch Request. Returns BlinkExecutionPayload JSON with unsigned Solana transaction.
   */
  async postBlink(request: Request): Promise<Response> {
    const correlationId = resolveCorrelationId(request.headers);
    const operation = "router.post_blink";
    try {
      const principalKey = this.rateLimiter.resolvePrincipalKey(request);
      this.rateLimiter.assertAllowed(principalKey, correlationId, operation);

      const url = new URL(request.url);
      const rawQuery = Object.fromEntries(url.searchParams.entries());
      const contentType = request.headers.get("content-type") ?? "";
      if (!contentType.toLowerCase().includes("application/json")) {
        throw new ValidationError({
          operation,
          layer: "router",
          correlationId,
          userMessage: "Send a JSON request body containing your Solana wallet account.",
          nextStep: "Set Content-Type to application/json and retry.",
        });
      }

      const rawBody = await request.json();
      const validated = parseBlinkPostInput(rawQuery, rawBody, correlationId);
      const payload = await this.service.createSafetyReceiptTransaction(validated, correlationId);

      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: buildSecurityHeaders({ correlationId, allowActionsCors: true }),
      });
    } catch (caught) {
      return mapErrorToResponse(caught, correlationId, operation, this.logger, true);
    }
  }
}
