/**
 * Centralized error mapping middleware turning DomainError and unexpected failures
 * into non-revealing external JSON responses with correlation IDs and security headers.
 */

import { DomainError, type ExternalErrorPayload } from "../core/errors.ts";
import type { StructuredLogger } from "../core/logging.ts";
import { buildSecurityHeaders } from "./security_headers_middleware.ts";

/**
 * Convert any thrown error inside a router handler into a safe HTTP Response.
 * Takes error, correlationId, operation name, logger, and optional Actions CORS toggle.
 * Returns Next/Fetch Response with non-revealing body and security headers.
 */
export function mapErrorToResponse(
  caught: unknown,
  correlationId: string,
  operation: string,
  logger: StructuredLogger,
  allowActionsCors = false,
): Response {
  const headers = buildSecurityHeaders({ correlationId, allowActionsCors });

  if (caught instanceof DomainError) {
    logger.logWarn(correlationId, operation, "Request rejected by domain rule", {
      layer: caught.layer,
      code: caught.code,
      entityName: caught.entityName,
      entityId: caught.entityId,
      httpStatus: caught.httpStatus,
      cause: caught.cause,
    });
    return new Response(JSON.stringify(caught.toExternalPayload()), {
      status: caught.httpStatus,
      headers,
    });
  }

  logger.logError(correlationId, operation, "Unexpected failure in request pipeline", {
    layer: "router",
    cause: caught,
  });

  const payload: ExternalErrorPayload = {
    error: "We could not complete your request right now because an unexpected server failure interrupted processing.",
    nextStep: "Try the action again in a moment, or share your support reference if it keeps failing.",
    code: "INTERNAL_FAILURE",
    supportReference: correlationId,
  };

  return new Response(JSON.stringify(payload), {
    status: 500,
    headers,
  });
}
