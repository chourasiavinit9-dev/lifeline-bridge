import type { GeminiCallOutcome } from '@/lib/server/gemini/geminiClient'
import { readConfiguredModels, runWithModelFallback } from '@/lib/server/gemini/modelFallback'
import { buildAiExtraction } from '../../support/aiFixtures'
import { silenceLogs } from '../../support/fixtures'

const ok: GeminiCallOutcome = { kind: 'ok', extraction: buildAiExtraction() }
const overloaded: GeminiCallOutcome = { kind: 'overloaded' }
const authError: GeminiCallOutcome = { kind: 'fatal', reason: 'auth' }

function scriptedCalls(script: Record<string, GeminiCallOutcome[]>) {
  return vi.fn((model: string) => Promise.resolve(script[model]?.shift() ?? overloaded))
}

const noWait = vi.fn(() => Promise.resolve())

beforeEach(() => silenceLogs())

describe('runWithModelFallback', () => {
  it('returns the first model’s answer without retrying', async () => {
    const callModel = scriptedCalls({ primary: [ok] })
    const outcome = await runWithModelFallback({
      models: ['primary', 'backup'],
      callModel,
      wait: noWait,
    })
    expect(outcome).toMatchObject({ kind: 'ok', model: 'primary', attempts: 1 })
  })

  it('retries the same model once after a 503, with backoff', async () => {
    const callModel = scriptedCalls({ primary: [overloaded, ok] })
    const outcome = await runWithModelFallback({ models: ['primary'], callModel, wait: noWait })
    expect(outcome).toMatchObject({ kind: 'ok', model: 'primary', attempts: 2 })
    expect(noWait).toHaveBeenCalledWith(600)
  })

  it('moves to the next model after two overloads', async () => {
    const callModel = scriptedCalls({ primary: [overloaded, overloaded], backup: [ok] })
    const outcome = await runWithModelFallback({
      models: ['primary', 'backup'],
      callModel,
      wait: noWait,
    })
    expect(outcome).toMatchObject({ kind: 'ok', model: 'backup', attempts: 3 })
    expect(callModel.mock.calls.map(([model]) => model)).toEqual(['primary', 'primary', 'backup'])
  })

  it('reports allOverloaded when every model stays busy', async () => {
    const outcome = await runWithModelFallback({
      models: ['a', 'b'],
      callModel: scriptedCalls({}),
      wait: noWait,
    })
    expect(outcome).toEqual({ kind: 'failed', reason: 'allOverloaded', attempts: 4 })
  })

  it('never retries an auth or validation failure', async () => {
    const callModel = scriptedCalls({ primary: [authError], backup: [ok] })
    const outcome = await runWithModelFallback({
      models: ['primary', 'backup'],
      callModel,
      wait: noWait,
    })
    expect(outcome).toEqual({ kind: 'failed', reason: 'fatal', attempts: 1 })
    expect(callModel).toHaveBeenCalledTimes(1)
  })

  it('waits for real when no wait function is injected', async () => {
    vi.useFakeTimers()
    const pending = runWithModelFallback({
      models: ['primary'],
      callModel: scriptedCalls({ primary: [overloaded, ok] }),
    })
    await vi.advanceTimersByTimeAsync(600)
    expect(await pending).toMatchObject({ kind: 'ok' })
    vi.useRealTimers()
  })
})

describe('readConfiguredModels', () => {
  it('reads a trimmed comma list from GEMINI_MODEL', () => {
    vi.stubEnv('GEMINI_MODEL', ' first , second ,')
    expect(readConfiguredModels()).toEqual(['first', 'second'])
  })

  it('falls back to the default list', () => {
    vi.stubEnv('GEMINI_MODEL', '')
    expect(readConfiguredModels()).toEqual(['gemini-3.8-flash', 'gemini-flash-latest'])
    vi.stubEnv('GEMINI_MODEL', undefined)
    expect(readConfiguredModels()).toEqual(['gemini-3.8-flash', 'gemini-flash-latest'])
  })
})
