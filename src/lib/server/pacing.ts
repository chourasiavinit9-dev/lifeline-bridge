// Time pacing for outbound calls: a delay for retry backoff and a minimum gap between requests.
import 'server-only'

/** Resolves after the given number of milliseconds. */
export function waitFor(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

interface PacerOptions {
  minIntervalMs: number
  /** A caller that would have to wait longer than this is refused instead of queued. */
  maxWaitMs: number
}

/** Returns takeTurn(): waits until this caller may send, or resolves false when the queue is too long. */
export function createRequestPacer({ minIntervalMs, maxWaitMs }: PacerOptions) {
  let nextTurnAt = 0
  return async function takeTurn(): Promise<boolean> {
    const now = Date.now()
    const waitMs = Math.max(0, nextTurnAt - now)
    if (waitMs > maxWaitMs) return false
    nextTurnAt = now + waitMs + minIntervalMs
    if (waitMs > 0) await waitFor(waitMs)
    return true
  }
}
