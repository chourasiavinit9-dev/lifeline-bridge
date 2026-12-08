// Promise-based delay used for retry backoff (Gemini model fallback, Overpass retry).
import 'server-only'

/** Resolves after the given number of milliseconds. */
export function waitFor(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}
