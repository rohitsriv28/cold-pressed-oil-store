/**
 * Structured JSON logger with level filtering and key-based redaction.
 * One JSON object per line keeps logs machine-readable and safe for shipping
 * to any later log or error-monitoring vendor.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

type LogFields = Record<string, unknown>

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
}

const SENSITIVE_KEY = /password|passphrase|secret|token|authorization|cookie|api[_-]?key|signature/i

const MAX_DEPTH = 5

let minimumWeight = LEVEL_WEIGHT.info

export function configureLogger(level: LogLevel): void {
  minimumWeight = LEVEL_WEIGHT[level]
}

function redact(value: unknown, depth = 0): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
    }
  }

  if (Array.isArray(value)) {
    return value.map((entry) => redact(entry, depth + 1))
  }

  if (value !== null && typeof value === 'object') {
    if (depth >= MAX_DEPTH) {
      return '[truncated]'
    }

    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        SENSITIVE_KEY.test(key) ? '[redacted]' : redact(entry, depth + 1),
      ]),
    )
  }

  return value
}

function write(
  stream: NodeJS.WriteStream,
  level: LogLevel,
  message: string,
  fields: LogFields,
): void {
  if (LEVEL_WEIGHT[level] < minimumWeight) {
    return
  }

  stream.write(
    `${JSON.stringify({
      time: new Date().toISOString(),
      level,
      message,
      ...(redact(fields) as Record<string, unknown>),
    })}\n`,
  )
}

export const logger = {
  debug(message: string, fields: LogFields = {}): void {
    write(process.stdout, 'debug', message, fields)
  },
  info(message: string, fields: LogFields = {}): void {
    write(process.stdout, 'info', message, fields)
  },
  warn(message: string, fields: LogFields = {}): void {
    write(process.stderr, 'warn', message, fields)
  },
  error(message: string, fields: LogFields = {}): void {
    write(process.stderr, 'error', message, fields)
  },
}
