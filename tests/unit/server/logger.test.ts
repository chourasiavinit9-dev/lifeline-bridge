// Structured log lines and safe error descriptions.
import { describeError, logger } from '@/lib/server/logger'

describe('logger', () => {
  it('writes info lines as JSON to stdout', () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true)
    logger.info('plan_built', { status: 'act' })
    const line = JSON.parse(String(write.mock.calls[0]?.[0]))
    expect(line).toMatchObject({ level: 'info', event: 'plan_built', status: 'act' })
  })

  it('writes warnings and errors to stderr', () => {
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true)
    logger.warn('slow_source')
    logger.error('route_failed')
    expect(write).toHaveBeenCalledTimes(2)
  })
})

describe('describeError', () => {
  it('summarises Error instances and labels anything else', () => {
    expect(describeError(new TypeError('bad input'))).toBe('TypeError: bad input')
    expect(describeError('plain string')).toBe('UnknownError')
  })
})
