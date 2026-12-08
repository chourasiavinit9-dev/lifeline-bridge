// Numeric limits shared by routes, services and the UI: payload sizes, rate limits, timeouts and cache sizes.

/** 16 KB for small JSON bodies (nearby search, packet verification). */
export const MAX_SMALL_BODY_BYTES = 16_384

export const MILLISECONDS_IN_SECOND = 1000
export const RATE_LIMIT_WINDOW_MS = 60_000
export const HEALTH_REQUESTS_PER_WINDOW = 60
export const MAX_TRACKED_RATE_LIMIT_CLIENTS = 5000

export const MAX_LOGGED_ERROR_CHARACTERS = 300

export const EXTERNAL_FETCH_TIMEOUT_MS = 6000
/** Earthquakes farther than this from the user are not reported. */
export const EARTHQUAKE_RADIUS_KM = 300

export const MAX_TEXT_CHARACTERS = 4000
/** 3.6 MB: base64 media plus text, kept under Vercel's 4.5 MB request limit. */
export const MAX_BRIDGE_BODY_BYTES = 3_774_874
export const BRIDGE_REQUESTS_PER_WINDOW = 10
