// The only place server code reads environment variables: each is validated with Zod; bad values count as unset.
import 'server-only'
import { z } from 'zod'
import { logger } from '@/lib/server/logger'

const MIN_SIGNING_SECRET_LENGTH = 16

const optionalText = z.string().trim().min(1).optional().catch(undefined)
const optionalUrl = (protocol: RegExp, hostname?: RegExp) =>
  z.url({ protocol, hostname }).optional().catch(undefined)
const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])$/

const serverEnvSchema = z.object({
  GEMINI_API_KEY: optionalText,
  /** Comma-separated fallback list; blank entries are dropped. */
  GEMINI_MODEL: z
    .string()
    .default('')
    .transform((list) => list.split(',').flatMap((model) => model.trim() || [])),
  FACT_CHECK_API_KEY: optionalText,
  TOMTOM_API_KEY: optionalText,
  /** Any value switches off the Nominatim nearby layer, as its usage policy requires to be possible. */
  NOMINATIM_DISABLED: optionalText,
  PACKET_SIGNING_SECRET: z.string().min(MIN_SIGNING_SECRET_LENGTH).optional().catch(undefined),
  UPSTASH_REDIS_REST_URL: optionalUrl(/^https$/),
  UPSTASH_REDIS_REST_TOKEN: optionalText,
  /** Used by tests only, to point every outbound service at a fake on this machine. */
  EXTERNAL_API_BASE_URL_OVERRIDE: optionalUrl(/^https?$/, LOOPBACK_HOST),
})

type ServerEnv = z.infer<typeof serverEnvSchema>

const reportedNames = new Set<string>()

/** Warns once, by name and never by value, when a variable is set but unusable. */
function reportIgnoredValues(env: ServerEnv): void {
  for (const name of serverEnvSchema.keyof().options) {
    if (env[name] !== undefined || !process.env[name] || reportedNames.has(name)) continue
    reportedNames.add(name)
    logger.warn('env_value_ignored', { name })
  }
}

/** Read on every call, so a changed environment is seen without a restart. */
export function readServerEnv(): ServerEnv {
  const env = serverEnvSchema.parse(process.env)
  reportIgnoredValues(env)
  return env
}
