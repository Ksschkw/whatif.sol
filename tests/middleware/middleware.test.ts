import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ValidationError } from "../../src/core/errors.ts";
import { StructuredLogger } from "../../src/core/logging.ts";
import { mapErrorToResponse } from "../../src/middleware/error_handler_middleware.ts";
import { FixedWindowRateLimiter } from "../../src/middleware/rate_limit_middleware.ts";

describe("middleware/rate_limit and error_handler", () => {
  it("blocks requests beyond maxRequests until window expires", () => {
    let nowMs = 10000;
    const limiter = new FixedWindowRateLimiter(30000, 2, () => nowMs);
    assert.equal(limiter.assertAllowed("ip:1.2.3.4", "corr-11111111", "token_check"), 1);
    assert.equal(limiter.assertAllowed("ip:1.2.3.4", "corr-11111111", "token_check"), 0);
    assert.throws(
      () => limiter.assertAllowed("ip:1.2.3.4", "corr-11111111", "token_check"),
      (err: unknown) => err instanceof Error && err.name === "RateLimitExceededError",
    );
    nowMs += 31000;
    assert.equal(limiter.assertAllowed("ip:1.2.3.4", "corr-11111111", "token_check"), 1);
  });

  it("strips internal stack and cause details from external HTTP error responses", async () => {
    const logger = new StructuredLogger(() => {});
    const domainErr = new ValidationError({
      operation: "token_check",
      layer: "schema",
      correlationId: "corr-safe-99",
      userMessage: "Enter a valid Solana token address.",
      nextStep: "Paste a 32-to-44 character Solana mint address and submit again.",
      cause: new Error("/internal/secret/path/db.sql failed"),
    });
    const domainResp = mapErrorToResponse(domainErr, "corr-safe-99", "token_check", logger);
    assert.equal(domainResp.status, 400);
    assert.equal(domainResp.headers.get("x-correlation-id"), "corr-safe-99");
    const bodyText = await domainResp.text();
    assert.equal(bodyText.includes("/internal/secret/path"), false);
    assert.equal(bodyText.includes("corr-safe-99"), true);

    const unexpectedResp = mapErrorToResponse(
      new Error("ECONNREFUSED postgres://admin:secret@10.0.0.5/db"),
      "corr-safe-100",
      "token_check",
      logger,
    );
    assert.equal(unexpectedResp.status, 500);
    const unexpectedText = await unexpectedResp.text();
    assert.equal(unexpectedText.includes("postgres://"), false);
    assert.equal(unexpectedText.includes("10.0.0.5"), false);
    assert.equal(unexpectedText.includes("corr-safe-100"), true);
  });
});
