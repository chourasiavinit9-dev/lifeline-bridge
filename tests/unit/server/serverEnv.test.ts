// Environment validation: usable values pass, unusable ones count as unset and are reported by name only.
import { logger } from '@/lib/server/logger'
import { readServerEnv } from '@/lib/server/serverEnv'

describe('readServerEnv', () => {
  it('splits the model list and trims keys', () => {
    vi.stubEnv('GEMINI_MODEL', ' first , second ,')
    vi.stubEnv('GEMINI_API_KEY', ' key-with-newline\n')
    expect(readServerEnv()).toMatchObject({
      GEMINI_MODEL: ['first', 'second'],
      GEMINI_API_KEY: 'key-with-newline',
    })
  })

  it('ignores unusable values and warns once per name without logging the value', () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined)
    vi.stubEnv('PACKET_SIGNING_SECRET', 'too-short')
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'http://not-https.example')
    expect(readServerEnv().PACKET_SIGNING_SECRET).toBeUndefined()
    expect(readServerEnv().UPSTASH_REDIS_REST_URL).toBeUndefined()
    expect(warn.mock.calls).toEqual([
      ['env_value_ignored', { name: 'PACKET_SIGNING_SECRET' }],
      ['env_value_ignored', { name: 'UPSTASH_REDIS_REST_URL' }],
    ])
  })

  it('treats empty values as unset without warning', () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined)
    vi.stubEnv('FACT_CHECK_API_KEY', '')
    expect(readServerEnv().FACT_CHECK_API_KEY).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  })
})
