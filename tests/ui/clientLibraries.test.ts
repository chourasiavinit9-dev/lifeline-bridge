// Browser-side libraries: JSON posting, last-plan storage, language store and media encoding.
import { loadLastPlan, saveLastPlan } from '@/lib/client/lastPlanStorage'
import {
  getLanguageSnapshot,
  getServerLanguageSnapshot,
  setStoredLanguage,
  subscribeToLanguage,
} from '@/lib/client/languageStore'
import {
  blobToBase64,
  downscalePhotoToJpeg,
  renderExamplePrescription,
} from '@/lib/client/mediaEncoding'
import { postJson } from '@/lib/client/postJson'
import { z } from 'zod'
import { buildPlan } from '../support/fixtures'

const schema = z.object({ value: z.number() })

describe('postJson', () => {
  it('returns validated data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ value: 1 }))),
    )
    expect(await postJson('/x', {}, schema)).toEqual({ kind: 'ok', data: { value: 1 } })
  })

  it('reports HTTP errors with the API error code, or UNKNOWN', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ error: 'RATE_LIMITED' }, { status: 429 }))),
    )
    expect(await postJson('/x', {}, schema)).toEqual({
      kind: 'httpError',
      status: 429,
      code: 'RATE_LIMITED',
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('oops', { status: 500 }))),
    )
    expect(await postJson('/x', {}, schema)).toEqual({
      kind: 'httpError',
      status: 500,
      code: 'UNKNOWN',
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json(['no error field'], { status: 502 }))),
    )
    expect(await postJson('/x', {}, schema)).toMatchObject({ code: 'UNKNOWN' })
  })

  it('reports network failures and invalid responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    )
    expect(await postJson('/x', {}, schema)).toEqual({ kind: 'networkError' })
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ value: 'one' }))),
    )
    expect(await postJson('/x', {}, schema)).toEqual({ kind: 'invalidResponse' })
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('not json'))),
    )
    expect(await postJson('/x', {}, schema)).toEqual({ kind: 'invalidResponse' })
  })
})

describe('lastPlanStorage', () => {
  it('saves a compact plan and loads it back', async () => {
    saveLastPlan(buildPlan({ sourceText: 'private text', handoffs: { fhirBundleJson: '{}' } }))
    const loaded = await loadLastPlan()
    expect(loaded?.sourceText).toBe('')
    expect(loaded?.handoffs).toEqual({})
  })

  it('returns null for missing, corrupt or invalid data and survives blocked storage', async () => {
    expect(await loadLastPlan()).toBeNull()
    window.localStorage.setItem('lifeline:lastPlan', '{bad json')
    expect(await loadLastPlan()).toBeNull()
    window.localStorage.setItem('lifeline:lastPlan', JSON.stringify({ status: 'nope' }))
    expect(await loadLastPlan()).toBeNull()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    expect(() => saveLastPlan(buildPlan())).not.toThrow()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(await loadLastPlan()).toBeNull()
  })
})

describe('languageStore', () => {
  it('defaults to English, stores Hindi and notifies subscribers', () => {
    expect(getServerLanguageSnapshot()).toBe('en')
    const listener = vi.fn()
    const unsubscribe = subscribeToLanguage(listener)
    setStoredLanguage('hi')
    expect(getLanguageSnapshot()).toBe('hi')
    expect(window.localStorage.getItem('lifeline:language')).toBe('hi')
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    setStoredLanguage('en')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('keeps working when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    setStoredLanguage('hi')
    expect(getLanguageSnapshot()).toBe('hi')
    setStoredLanguage('en')
  })
})

describe('mediaEncoding', () => {
  const originalGetContext = Object.getOwnPropertyDescriptor(
    HTMLCanvasElement.prototype,
    'getContext',
  )
  const originalToBlob = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'toBlob')

  afterEach(() => {
    if (originalGetContext)
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', originalGetContext)
    if (originalToBlob) Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', originalToBlob)
  })

  function stubCanvas(blob: Blob | null, context: object | null = buildContext()) {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: () => context,
    })
    Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
      configurable: true,
      value: (callback: (result: Blob | null) => void) => callback(blob),
    })
    return context
  }

  function buildContext() {
    return { drawImage: vi.fn(), fillRect: vi.fn(), fillText: vi.fn(), fillStyle: '', font: '' }
  }

  it('encodes a blob as base64', async () => {
    expect(await blobToBase64(new Blob(['hi']))).toBe('aGk=')
  })

  it('downscales a large photo to fit 1600 px', async () => {
    const close = vi.fn()
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(() => Promise.resolve({ width: 4000, height: 3000, close })),
    )
    const context = buildContext()
    stubCanvas(new Blob(['jpeg'], { type: 'image/jpeg' }), context)
    const jpegPhoto = await downscalePhotoToJpeg(new Blob(['raw']))
    expect(jpegPhoto.type).toBe('image/jpeg')
    expect(context.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1600, 1200)
    expect(close).toHaveBeenCalled()
  })

  it('draws the example prescription line by line', async () => {
    const context = buildContext()
    stubCanvas(new Blob(['png'], { type: 'image/png' }), context)
    await renderExamplePrescription(['a', 'b'])
    expect(context.fillText).toHaveBeenCalledTimes(2)
  })

  it('fails clearly when the canvas cannot export or has no 2d context', async () => {
    stubCanvas(null)
    await expect(renderExamplePrescription(['a'])).rejects.toThrow('canvas export failed')
    stubCanvas(null, null)
    await expect(renderExamplePrescription(['a'])).rejects.toThrow('canvas 2d unavailable')
  })
})
