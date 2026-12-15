/**
 * Structured error hierarchy splitting internal diagnostics from user-facing messages.
 * Every domain error carries an explicit operation, layer, correlation ID, and actionable user text.
 */

export type ArchitectureLayer = "entity" | "schema" | "crud" | "service" | "router" | "resilience" | "middleware";

export interface ErrorDetails {
  readonly operation: string;
  readonly layer: ArchitectureLayer;
  readonly entityName?: string;
  readonly entityId?: string;
  readonly correlationId: string;
  readonly userMessage: string;
  readonly nextStep: string;
  readonly httpStatus: number;
  readonly code: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
  readonly cause?: unknown;
}

export interface ExternalErrorPayload {
  readonly error: string;
  readonly nextStep: string;
  readonly code: string;
  readonly supportReference: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

/**
 * Base class for all structured domain errors.
 * Takes ErrorDetails containing internal context and safe user-facing wording.
 * Never exposes stack traces, file paths, hostnames, or raw database IDs in external payloads.
 */
export class DomainError extends Error {
  readonly operation: string;
  readonly layer: ArchitectureLayer;
  readonly entityName?: string;
  readonly entityId?: string;
  readonly correlationId: string;
  readonly userMessage: string;
  readonly nextStep: string;
  readonly httpStatus: number;
  readonly code: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;

  constructor(details: ErrorDetails) {
    super(`${details.layer}.${details.operation} failed [${details.code}]: ${details.userMessage}`, {
      cause: details.cause,
    });
    this.name = "DomainError";
    this.operation = details.operation;
    this.layer = details.layer;
    this.entityName = details.entityName;
    this.entityId = details.entityId;
    this.correlationId = details.correlationId;
    this.userMessage = details.userMessage;
    this.nextStep = details.nextStep;
    this.httpStatus = details.httpStatus;
    this.code = details.code;
    this.fieldErrors = details.fieldErrors;
  }

  /**
   * Build the non-revealing HTTP payload safe for external clients.
   * Returns ExternalErrorPayload with actionable text and correlation reference.
   */
  toExternalPayload(): ExternalErrorPayload {
    return {
      error: this.userMessage,
      nextStep: this.nextStep,
      code: this.code,
      supportReference: this.correlationId,
      ...(this.fieldErrors ? { fieldErrors: this.fieldErrors } : {}),
    };
  }
}

export class ValidationError extends DomainError {
  constructor(
    details: Omit<ErrorDetails, "httpStatus" | "code"> & { code?: string },
  ) {
    super({
      ...details,
      httpStatus: 400,
      code: details.code ?? "VALIDATION_FAILED",
    });
    this.name = "ValidationError";
  }
}

export class NotFoundError extends DomainError {
  constructor(
    details: Omit<ErrorDetails, "httpStatus" | "code"> & { code?: string },
  ) {
    super({
      ...details,
      httpStatus: 404,
      code: details.code ?? "RESOURCE_NOT_FOUND",
    });
    this.name = "NotFoundError";
  }
}

export class ConflictError extends DomainError {
  constructor(
    details: Omit<ErrorDetails, "httpStatus" | "code"> & { code?: string },
  ) {
    super({
      ...details,
      httpStatus: 409,
      code: details.code ?? "CONFLICT",
    });
    this.name = "ConflictError";
  }
}

export class UnauthorizedError extends DomainError {
  constructor(
    details: Omit<ErrorDetails, "httpStatus" | "code"> & { code?: string },
  ) {
    super({
      ...details,
      httpStatus: 401,
      code: details.code ?? "UNAUTHORIZED",
    });
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends DomainError {
  constructor(
    details: Omit<ErrorDetails, "httpStatus" | "code"> & { code?: string },
  ) {
    super({
      ...details,
      httpStatus: 403,
      code: details.code ?? "FORBIDDEN",
    });
    this.name = "ForbiddenError";
  }
}

export class RateLimitExceededError extends DomainError {
  constructor(
    details: Omit<ErrorDetails, "httpStatus" | "code"> & { code?: string },
  ) {
    super({
      ...details,
      httpStatus: 429,
      code: details.code ?? "RATE_LIMIT_EXCEEDED",
    });
    this.name = "RateLimitExceededError";
  }
}

export class OutboundUnavailableError extends DomainError {
  constructor(
    details: Omit<ErrorDetails, "httpStatus" | "code"> & { code?: string },
  ) {
    super({
      ...details,
      httpStatus: 503,
      code: details.code ?? "OUTBOUND_UNAVAILABLE",
    });
    this.name = "OutboundUnavailableError";
  }
}
