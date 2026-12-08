// Numeric limits shared by routes, services and the UI: payload sizes, rate limits, timeouts and cache sizes.

/** 16 KB for small JSON bodies (nearby search, packet verification). */
export const MAX_SMALL_BODY_BYTES = 16_384

export const MILLISECONDS_IN_SECOND = 1000
export const RATE_LIMIT_WINDOW_MS = 60_000
export const HEALTH_REQUESTS_PER_WINDOW = 60
export const MAX_TRACKED_RATE_LIMIT_CLIENTS = 5000
/** A slow shared store must never slow requests down; past this the memory limiter decides. */
export const REDIS_TIMEOUT_MS = 1000

export const MAX_LOGGED_ERROR_CHARACTERS = 300

export const EXTERNAL_FETCH_TIMEOUT_MS = 6000
/** Earthquakes farther than this from the user are not reported. */
export const EARTHQUAKE_RADIUS_KM = 300

export const MAX_TEXT_CHARACTERS = 4000
/** 3.6 MB: base64 media plus text, kept under Vercel's 4.5 MB request limit. */
export const MAX_BRIDGE_BODY_BYTES = 3_774_874
export const BRIDGE_REQUESTS_PER_WINDOW = 10

/** 1.5 MB: photos are downscaled in the browser before upload. */
export const MAX_IMAGE_BYTES = 1_572_864
/** 1 MB voice note. */
export const MAX_AUDIO_BYTES = 1_048_576
/** Per call; a busy model often answers 504 after ~20 s, so give up sooner and try the next one. */
export const GEMINI_TIMEOUT_MS = 12_000
/** Whole extraction stage, all models and retries included; the rules-only plan follows if it runs out. */
export const GEMINI_TOTAL_BUDGET_MS = 25_000
export const GEMINI_RETRY_BACKOFF_MS = 600
export const AI_CACHE_MAX_ENTRIES = 200
/** 30 minutes. */
export const AI_CACHE_TTL_MS = 1_800_000

export const NEARBY_REQUESTS_PER_WINDOW = 20
export const PACKET_REQUESTS_PER_WINDOW = 30
export const NEARBY_CACHE_MAX_ENTRIES = 200
/** 10 minutes. */
export const NEARBY_CACHE_TTL_MS = 600_000
/** 24 hours: the last good answer for a location is served (marked stale) when every mirror fails. */
export const NEARBY_LAST_GOOD_TTL_MS = 86_400_000
export const NEARBY_SEARCH_RADIUS_METRES = 5000
export const MAX_NEARBY_PLACES = 12
/** Overpass is slower than the other sources; allow it a little longer. */
export const OVERPASS_TIMEOUT_SECONDS = 8
/** Per mirror; mirrors are asked in parallel waves, so a slow one never blocks the answer for long. */
export const OVERPASS_MIRROR_TIMEOUT_MS = 5000
