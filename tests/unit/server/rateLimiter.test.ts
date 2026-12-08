// The shared Redis limiter and its fallback to memory.
import { createRateLimiter } from '@/lib/server/rateLimiter'
import { checkRedisRate, readRedisConfig } from '@/lib/server/redisRateLimiter'
import { silenceLogs, stubFetchByUrl } from '../../support/fixtures'

const policy = { maxRequests: 2, windowMs: 60_000 }
const readSentBody = (fetchMock: ReturnType<typeof stubFetchByUrl>): string => {
  const body = fetchMock.mock.calls[0]?.[1]?.body
  return typeof body === 'string' ? body : ''
}
const config = { restUrl: 'https://redis.example', token: 'test-token' }

beforeEach(() => silenceLogs())

describe('readRedisConfig', () => {
  it('needs both the REST URL and token', () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '')
    expect(readRedisConfig()).toBeNull()
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token')
    expect(readRedisConfig()).toEqual(config)
  })
})

describe('checkRedisRate', () => {
  it('allows requests within the shared count and sends INCR, PEXPIRE NX and PTTL', async () => {
    const fetchMock = stubFetchByUrl({
      'redis.example/pipeline': { body: [{ result: 1 }, { result: 1 }, { result: 60_000 }] },
    })
    expect(await checkRedisRate(config, 'rate:bridge:1.2.3.4', policy)).toEqual({
      isAllowed: true,
      retryAfterSeconds: 0,
    })
    const body = readSentBody(fetchMock)
    expect(JSON.parse(body)).toEqual([
      ['INCR', 'rate:bridge:1.2.3.4'],
      ['PEXPIRE', 'rate:bridge:1.2.3.4', '60000', 'NX'],
      ['PTTL', 'rate:bridge:1.2.3.4'],
    ])
  })

  it('blocks over the limit with Retry-After from the remaining window', async () => {
    stubFetchByUrl({
      'redis.example/pipeline': { body: [{ result: 3 }, { result: 0 }, { result: 12_400 }] },
    })
    expect(await checkRedisRate(config, 'k', policy)).toEqual({
      isAllowed: false,
      retryAfterSeconds: 13,
    })
  })

  it.each([
    ['an HTTP error', { status: 500, body: {} }],
    ['an unexpected reply', { body: { error: 'WRONGTYPE' } }],
    ['a network error', 'network-error' as const],
  ])('returns null on %s so memory limits take over', async (_label, reply) => {
    stubFetchByUrl({ 'redis.example/pipeline': reply })
    expect(await checkRedisRate(config, 'k', policy)).toBeNull()
  })
})

describe('createRateLimiter', () => {
  it('uses memory counts when Redis is not configured', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '')
    const limiter = createRateLimiter({ routeName: 'bridge', maxRequests: 1, windowMs: 60_000 })
    expect((await limiter.checkRequest('ip')).isAllowed).toBe(true)
    expect((await limiter.checkRequest('ip')).isAllowed).toBe(false)
  })

  it('uses the shared Redis decision when configured, keyed by route and client', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token')
    const fetchMock = stubFetchByUrl({
      'redis.example/pipeline': { body: [{ result: 9 }, { result: 0 }, { result: 1000 }] },
    })
    const limiter = createRateLimiter({ routeName: 'nearby', maxRequests: 5, windowMs: 60_000 })
    expect(await limiter.checkRequest('10.0.0.1')).toEqual({
      isAllowed: false,
      retryAfterSeconds: 1,
    })
    expect(readSentBody(fetchMock)).toContain('rate:nearby:10.0.0.1')
  })

  it('falls back to memory counts when Redis fails', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token')
    stubFetchByUrl({ 'redis.example/pipeline': 'network-error' })
    const limiter = createRateLimiter({ routeName: 'bridge', maxRequests: 1, windowMs: 60_000 })
    expect((await limiter.checkRequest('ip')).isAllowed).toBe(true)
    expect((await limiter.checkRequest('ip')).isAllowed).toBe(false)
  })
})
