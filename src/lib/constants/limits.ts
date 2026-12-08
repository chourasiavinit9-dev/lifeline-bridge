// Numeric limits shared by routes, services and the UI: payload sizes, rate limits, timeouts and cache sizes.

/** 16 KB for small JSON bodies (nearby search, packet verification). */
export const MAX_SMALL_BODY_BYTES = 16_384

export const MILLISECONDS_IN_SECOND = 1000
export const RATE_LIMIT_WINDOW_MS = 60_000
export const HEALTH_REQUESTS_PER_WINDOW = 60
export const MAX_TRACKED_RATE_LIMIT_CLIENTS = 5000

export const MAX_LOGGED_ERROR_CHARACTERS = 300
