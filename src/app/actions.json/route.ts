import { resolveCorrelationId } from "@/middleware/correlation_middleware";
import { buildSecurityHeaders } from "@/middleware/security_headers_middleware";

/**
 * Solana Actions discovery manifest (/actions.json) mapping Blink routes.
 */
export function GET(request: Request): Response {
  const correlationId = resolveCorrelationId(request.headers);
  const manifest = {
    rules: [
      {
        pathPattern: "/api/actions/**",
        apiPath: "/api/actions/**",
      },
      {
        pathPattern: "/",
        apiPath: "/api/actions/token-check",
      },
    ],
  };

  return new Response(JSON.stringify(manifest), {
    status: 200,
    headers: buildSecurityHeaders({ correlationId, allowActionsCors: true }),
  });
}
