/**
 * Structured JSON logger with centralized key-based and value-pattern redaction.
 * Ensures credentials, API keys, tokens, and unnecessary PII never reach logs.
 */

export type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";

const SENSITIVE_KEY_PATTERN = /(key|secret|token|password|pass_hash|authorization|cookie|private|credential|apiKey)/i;
const SENSITIVE_VALUE_PATTERNS: readonly RegExp[] = [
  /CG-[A-Za-z0-9_-]{12,}/g,
  /gsk_[A-Za-z0-9]{16,}/g,
  /sk-[A-Za-z0-9]{16,}/g,
  /Bearer\s+[A-Za-z0-9._-]+/gi,
];

export interface LogRecord {
  readonly timestamp: string;
  readonly level: LogLevel;
  readonly correlationId: string;
  readonly operation: string;
  readonly message: string;
  readonly context?: Readonly<Record<string, unknown>>;
}

function redactString(inputText: string): string {
  let sanitized = inputText.replace(/[\r\n]+/g, " ");
  for (const pattern of SENSITIVE_VALUE_PATTERNS) {
    sanitized = sanitized.replace(pattern, "[REDACTED]");
  }
  return sanitized;
}

function redactValue(keyName: string, rawValue: unknown, depth: number): unknown {
  if (depth > 4) return "[MAX_DEPTH]";
  if (SENSITIVE_KEY_PATTERN.test(keyName)) {
    if (typeof rawValue === "string" && rawValue.length >= 8) {
      return `[REDACTED_LAST4:${rawValue.slice(-4)}]`;
    }
    return "[REDACTED]";
  }
  if (typeof rawValue === "string") return redactString(rawValue);
  if (typeof rawValue === "number" || typeof rawValue === "boolean" || rawValue === null) return rawValue;
  if (rawValue instanceof Error) {
    return {
      errorName: rawValue.name,
      errorMessage: redactString(rawValue.message),
    };
  }
  if (Array.isArray(rawValue)) {
    return rawValue.slice(0, 25).map((item) => redactValue(keyName, item, depth + 1));
  }
  if (typeof rawValue === "object") {
    const out: Record<string, unknown> = {};
    for (const [entryKey, entryValue] of Object.entries(rawValue as Record<string, unknown>)) {
      out[entryKey] = redactValue(entryKey, entryValue, depth + 1);
    }
    return out;
  }
  return String(rawValue);
}

export class StructuredLogger {
  private readonly sink: (line: string, level: LogLevel) => void;

  constructor(sink?: (line: string, level: LogLevel) => void) {
    this.sink =
      sink ??
      ((line: string, level: LogLevel) => {
        if (level === "ERROR") console.error(line);
        else if (level === "WARN") console.warn(line);
        else console.info(line);
      });
  }

  /**
   * Emit a redacted structured log record.
   * Takes level, correlationId, operation name, message, and optional context fields.
   * Returns the emitted LogRecord (for testing/audit verification).
   */
  emit(
    level: LogLevel,
    correlationId: string,
    operation: string,
    message: string,
    context?: Readonly<Record<string, unknown>>,
  ): LogRecord {
    const safeContext = context ? (redactValue("context", context, 0) as Record<string, unknown>) : undefined;
    const record: LogRecord = {
      timestamp: new Date().toISOString(),
      level,
      correlationId: redactString(correlationId),
      operation: redactString(operation),
      message: redactString(message),
      ...(safeContext ? { context: safeContext } : {}),
    };
    this.sink(JSON.stringify(record), level);
    return record;
  }

  logInfo(correlationId: string, operation: string, message: string, context?: Readonly<Record<string, unknown>>): LogRecord {
    return this.emit("INFO", correlationId, operation, message, context);
  }

  logWarn(correlationId: string, operation: string, message: string, context?: Readonly<Record<string, unknown>>): LogRecord {
    return this.emit("WARN", correlationId, operation, message, context);
  }

  logError(correlationId: string, operation: string, message: string, context?: Readonly<Record<string, unknown>>): LogRecord {
    return this.emit("ERROR", correlationId, operation, message, context);
  }
}
