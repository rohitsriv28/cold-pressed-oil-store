/**
 * Minimal structured logger. Emits one JSON object per line to stdout/stderr so
 * logs stay machine-readable. A vendor-backed logger is a later concern (P1-14).
 */

type LogLevel = 'info' | 'warn' | 'error'
type LogFields = Record<string, unknown>

function write(
  stream: NodeJS.WriteStream,
  level: LogLevel,
  message: string,
  fields: LogFields,
): void {
  stream.write(
    `${JSON.stringify({ time: new Date().toISOString(), level, message, ...fields })}\n`,
  )
}

export const logger = {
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
