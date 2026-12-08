import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WaveformStrip } from '@/components/bento/WaveformStrip'
import { FirstAidCard } from '@/components/results/FirstAidCard'
import { StatusCard } from '@/components/results/StatusCard'
import { InputWorkbench } from '@/components/workbench/InputWorkbench'
import { ExamplePills } from '@/components/workbench/ExamplePills'
import { useDictation } from '@/hooks/useDictation'
import { useLanguage } from '@/hooks/useLanguage'
import { useNearbyHelp } from '@/hooks/useNearbyHelp'
import { useWorkbench } from '@/hooks/useWorkbench'
import { renderWithLanguage, stubJsonFetch } from '../support/renderWithLanguage'
import { buildEmergencyPlan } from '../support/uiFixtures'

vi.mock('@/lib/client/mediaEncoding', () => ({
  blobToBase64: vi.fn(() => Promise.resolve('BASE64DATA')),
  downscalePhotoToJpeg: vi.fn((file: Blob) => Promise.resolve(file)),
  renderExamplePrescription: vi.fn(() => Promise.resolve(new Blob(['png']))),
}))

function WorkbenchWithExamples() {
  const { language } = useLanguage()
  const workbench = useWorkbench(language)
  return (
    <>
      <InputWorkbench workbench={workbench} />
      <ExamplePills onPick={workbench.applyExample} />
    </>
  )
}

function readBody(fetchMock: ReturnType<typeof stubJsonFetch>): unknown {
  const body = fetchMock.mock.calls[0]?.[1]?.body
  return typeof body === 'string' ? JSON.parse(body) : null
}

describe('workbench submissions', () => {
  it('sends the generated prescription photo with the photo example', async () => {
    const fetchMock = stubJsonFetch({ '/api/bridge': { body: buildEmergencyPlan() } })
    renderWithLanguage(<WorkbenchWithExamples />)
    await userEvent.click(screen.getByRole('button', { name: 'Prescription photo' }))
    expect(await screen.findByRole('button', { name: 'Remove Photo attached' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Bridge it', hidden: true }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(readBody(fetchMock)).toMatchObject({ image: { base64: 'BASE64DATA' } })
  })

  it('sends an attached voice note and clears it when a text example is chosen', async () => {
    const fetchMock = stubJsonFetch({ '/api/bridge': { body: buildEmergencyPlan() } })
    renderWithLanguage(<WorkbenchWithExamples />)
    await userEvent.upload(
      screen.getByLabelText('Add voice note'),
      new File(['a'], 'n.ogg', { type: 'audio/ogg' }),
    )
    await screen.findByRole('button', { name: 'Remove Voice note attached' })
    await userEvent.click(screen.getByRole('button', { name: 'Bridge it', hidden: true }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(readBody(fetchMock)).toMatchObject({ audio: { base64: 'BASE64DATA' } })
    await userEvent.click(screen.getByRole('button', { name: 'Viral forward' }))
    expect(
      screen.queryByRole('button', { name: 'Remove Voice note attached' }),
    ).not.toBeInTheDocument()
  })
})

describe('small presentational branches', () => {
  it('animates the waveform only while dictation is active', () => {
    const { container, rerender } = render(<WaveformStrip isActive={false} />)
    expect(container.firstChild).not.toHaveClass('is-active')
    rerender(<WaveformStrip isActive />)
    expect(container.firstChild).toHaveClass('is-active')
  })

  it('renders no first-aid card when no emergency rule fired', () => {
    const { container } = renderWithLanguage(<FirstAidCard guides={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('falls back to 112 when an emergency plan has no rule number', () => {
    renderWithLanguage(<StatusCard plan={buildEmergencyPlan({ emergencies: [] })} />)
    expect(screen.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112')
  })
})

describe('hook guards', () => {
  it('useLanguage refuses to run outside its provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => renderHook(() => useLanguage())).toThrow(
      'useLanguage must be used inside LanguageProvider',
    )
  })

  it('useDictation does nothing when started without browser support', () => {
    const { result } = renderHook(() => useDictation('en', vi.fn()))
    expect(result.current.isSupported).toBe(false)
    act(() => result.current.start())
    expect(result.current.isListening).toBe(false)
  })

  it('useDictation skips results that have no transcript', () => {
    const onTranscript = vi.fn()
    const instances: { onresult: ((event: unknown) => void) | null }[] = []
    vi.stubGlobal(
      'SpeechRecognition',
      class {
        onresult: ((event: unknown) => void) | null = null
        start = vi.fn()
        stop = vi.fn()
        constructor() {
          instances.push(this)
        }
      },
    )
    const { result } = renderHook(() => useDictation('hi', onTranscript))
    act(() => result.current.start())
    act(() =>
      instances[0]?.onresult?.({ resultIndex: 0, results: [Object.assign([], { isFinal: true })] }),
    )
    expect(onTranscript).not.toHaveBeenCalled()
  })

  it('useNearbyHelp ignores a reply for a location that has since changed', async () => {
    let resolveFirst: (response: Response) => void = () => undefined
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFirst = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(({ coordinates }) => useNearbyHelp(coordinates), {
      initialProps: { coordinates: { latitude: 1, longitude: 1 } },
    })
    const firstResolve = resolveFirst
    rerender({ coordinates: { latitude: 2, longitude: 2 } })
    await act(async () => {
      firstResolve(
        Response.json({ places: [], isUnavailable: false, isFromCache: false, isStale: false }),
      )
      await Promise.resolve()
    })
    expect(result.current).toEqual({ phase: 'loading' })
  })
})

describe('languageStore without usable storage', () => {
  it('reads English when localStorage throws on a fresh module', async () => {
    vi.resetModules()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const freshStore = await import('@/lib/client/languageStore')
    expect(freshStore.getLanguageSnapshot()).toBe('en')
  })
})
