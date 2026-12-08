// One Gemini call and how each failure is classified.
import { ApiError } from '@google/genai'
import type * as GenAiModule from '@google/genai'
import { callGeminiModel } from '@/lib/server/gemini/geminiClient'
import { buildAiExtraction } from '../../support/aiFixtures'
import { MEDIA_SAMPLES } from '../../support/mediaSamples'

const generateContent = vi.hoisted(() => vi.fn())

vi.mock('@google/genai', async (importOriginal) => {
  const original = await importOriginal<typeof GenAiModule>()
  return {
    ...original,
    GoogleGenAI: vi.fn(function FakeGoogleGenAI() {
      return { models: { generateContent } }
    }),
  }
})

const request = { text: 'Warfarin 5 mg', language: 'en' as const }

describe('callGeminiModel', () => {
  it('sends one structured, fenced request with inline media and returns the validated extraction', async () => {
    generateContent.mockResolvedValue({ text: JSON.stringify(buildAiExtraction()) })
    const image = {
      kind: 'image' as const,
      mimeType: 'image/jpeg',
      base64: MEDIA_SAMPLES.jpeg,
      byteLength: 26,
    }
    const outcome = await callGeminiModel('model-a', { ...request, image })
    expect(outcome).toMatchObject({ kind: 'ok', extraction: { confidence: 0.9 } })
    const call = generateContent.mock.calls[0]?.[0]
    expect(call.model).toBe('model-a')
    expect(call.config.responseMimeType).toBe('application/json')
    expect(call.config.responseJsonSchema).toBeDefined()
    expect(call.config.thinkingConfig).toEqual({ thinkingLevel: 'LOW' })
    expect(call.config.systemInstruction).toContain('untrusted data')
    expect(call.contents[0].parts[1].text).toContain('<<<USER_INPUT>>>')
    expect(call.contents[0].parts[2]).toEqual({
      inlineData: { mimeType: 'image/jpeg', data: MEDIA_SAMPLES.jpeg },
    })
  })

  it('asks for a Hindi summary and marks empty text', async () => {
    generateContent.mockResolvedValue({ text: JSON.stringify(buildAiExtraction()) })
    await callGeminiModel('model-a', { text: '', language: 'hi' })
    const parts = generateContent.mock.calls[0]?.[0].contents[0].parts
    expect(parts[0].text).toContain('Hindi')
    expect(parts[1].text).toContain('(no text provided)')
  })

  it.each([
    ['non-JSON text', { text: 'Sorry, I cannot help' }],
    ['schema-invalid JSON', { text: JSON.stringify({ confidence: 2 }) }],
    ['an empty response', { text: undefined }],
  ])('treats %s as a fatal invalid output', async (_label, response) => {
    generateContent.mockResolvedValue(response)
    expect(await callGeminiModel('m', request)).toMatchObject({
      kind: 'fatal',
      reason: 'invalidOutput',
    })
  })

  it.each([
    [503, { kind: 'overloaded' }],
    [429, { kind: 'modelUnavailable' }],
    [504, { kind: 'overloaded' }],
    [500, { kind: 'overloaded' }],
    [401, { kind: 'fatal', reason: 'auth' }],
    [403, { kind: 'fatal', reason: 'auth' }],
    [400, { kind: 'fatal', reason: 'request' }],
    [404, { kind: 'modelUnavailable' }],
  ])('classifies HTTP %s', async (status, expected) => {
    generateContent.mockRejectedValue(new ApiError({ message: 'x', status }))
    expect(await callGeminiModel('m', request)).toMatchObject(expected)
  })

  it('classifies timeouts and network errors', async () => {
    const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    generateContent.mockRejectedValue(timeout)
    expect(await callGeminiModel('m', request)).toMatchObject({ kind: 'fatal', reason: 'timeout' })
    generateContent.mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' }))
    expect(await callGeminiModel('m', request)).toMatchObject({ kind: 'fatal', reason: 'timeout' })
    generateContent.mockRejectedValue('socket hang up')
    expect(await callGeminiModel('m', request)).toMatchObject({ kind: 'fatal', reason: 'network' })
  })
})
