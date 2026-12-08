// Structured JSON logger for server code; never receives secrets or raw user input.
import 'server-only'
import { MAX_LOGGED_ERROR_CHARACTERS } from '@/lib/constants/limits'

type LogLevel = 'info' | 'warn' | 'error'
type LogFieldValue = string | number | boolean | undefined
export type LogFields = Record<string, LogFieldValue>

/** Reduces any thrown value to a short, non-sensitive label for logs. */
export function describeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`.slice(0, MAX_LOGGED_ERROR_CHARACTERS)
  }
  return 'UnknownError'
}

function writeLogLine(level: LogLevel, event: string, fields: LogFields): void {
  const line = JSON.stringify({ level, event, time: new Date().toISOString(), ...fields })
  const stream = level === 'info' ? process.stdout : process.stderr
  stream.write(`${line}\n`)
}

export const logger = {
  info: (event: string, fields: LogFields = {}) => writeLogLine('info', event, fields),
  warn: (event: string, fields: LogFields = {}) => writeLogLine('warn', event, fields),
  error: (event: string, fields: LogFields = {}) => writeLogLine('error', event, fields),
}
