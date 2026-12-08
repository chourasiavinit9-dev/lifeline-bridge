// The per-instance rate limit window.
import { createMemoryRateLimiter } from '@/lib/server/memoryRateLimiter'

describe('createMemoryRateLimiter', () => {
  it('allows requests up to the limit and blocks the next one', () => {
    const limiter = createMemoryRateLimiter({ maxRequests: 2, windowMs: 1000 })
    expect(limiter.checkRequest('ip-1', 0).isAllowed).toBe(true)
    expect(limiter.checkRequest('ip-1', 10).isAllowed).toBe(true)
    const blocked = limiter.checkRequest('ip-1', 20)
    expect(blocked.isAllowed).toBe(false)
    expect(blocked.retryAfterSeconds).toBe(1)
  })

  it('tracks each client separately', () => {
    const limiter = createMemoryRateLimiter({ maxRequests: 1, windowMs: 1000 })
    limiter.checkRequest('ip-1', 0)
    expect(limiter.checkRequest('ip-2', 0).isAllowed).toBe(true)
  })

  it('starts a fresh window after the window length passes', () => {
    const limiter = createMemoryRateLimiter({ maxRequests: 1, windowMs: 1000 })
    limiter.checkRequest('ip-1', 0)
    expect(limiter.checkRequest('ip-1', 500).isAllowed).toBe(false)
    expect(limiter.checkRequest('ip-1', 1000).isAllowed).toBe(true)
  })

  it('evicts expired windows when tracking too many clients', () => {
    const limiter = createMemoryRateLimiter({ maxRequests: 1, windowMs: 1000 })
    for (let clientIndex = 0; clientIndex < 5000; clientIndex += 1) {
      limiter.checkRequest(`ip-${clientIndex}`, 0)
    }
    expect(limiter.checkRequest('ip-0', 2000).isAllowed).toBe(true)
    expect(limiter.checkRequest('ip-0', 2001).isAllowed).toBe(false)
  })

  it('keeps still-active windows when evicting', () => {
    const limiter = createMemoryRateLimiter({ maxRequests: 1, windowMs: 1000 })
    for (let clientIndex = 0; clientIndex < 5000; clientIndex += 1) {
      limiter.checkRequest(`ip-${clientIndex}`, 500)
    }
    limiter.checkRequest('newcomer', 900)
    expect(limiter.checkRequest('ip-1', 900).isAllowed).toBe(false)
  })
})
