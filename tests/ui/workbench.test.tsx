// The input workbench: typing, dictation, attachments and location.
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InputWorkbench } from '@/components/workbench/InputWorkbench'
import { useWorkbench } from '@/hooks/useWorkbench'
import { useLanguage } from '@/hooks/useLanguage'
import { findAxeViolations, renderWithLanguage } from '../support/renderWithLanguage'

vi.mock('@/lib/client/mediaEncoding', () => ({
  blobToBase64: vi.fn(() => Promise.resolve('BASE64')),
  downscalePhotoToJpeg: vi.fn((file: Blob) => Promise.resolve(file)),
  renderExamplePrescription: vi.fn(() => Promise.resolve(new Blob(['png']))),
}))

function WorkbenchHarness() {
  const { language } = useLanguage()
  const workbench = useWorkbench(language)
  return <InputWorkbench workbench={workbench} />
}

class FakeRecognition {
  static readonly instances: FakeRecognition[] = []
  lang = ''
  continuous = false
  interimResults = true
  onresult: ((event: unknown) => void) | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn(() => this.onend?.())
  constructor() {
    FakeRecognition.instances.push(this)
  }
}

function speechEvent(transcripts: [string, boolean][]) {
  const speechResults = transcripts.map(([transcript, isFinal]) =>
    Object.assign([{ transcript }], { isFinal }),
  )
  return { resultIndex: 0, results: speechResults }
}

describe('InputWorkbench', () => {
  it('has a labelled text box, hint and no axe violations', async () => {
    const { container } = renderWithLanguage(<WorkbenchHarness />)
    expect(screen.getByLabelText(/Situation, symptoms/)).toHaveAccessibleDescription(
      /Do not include names/,
    )
    expect(screen.queryByRole('button', { name: 'Dictate' })).not.toBeInTheDocument()
    expect(await findAxeViolations(container)).toEqual([])
  })

  it('dictates in the interface language and appends only final phrases', async () => {
    vi.stubGlobal('webkitSpeechRecognition', FakeRecognition)
    renderWithLanguage(<WorkbenchHarness />)
    await userEvent.type(screen.getByLabelText(/Situation, symptoms/), 'Help')
    await userEvent.click(screen.getByRole('button', { name: 'Dictate' }))
    expect(FakeRecognition.instances.at(-1)?.lang).toBe('en-IN')
    expect(screen.getByText('Listening…')).toHaveAttribute('aria-live', 'polite')
    act(() =>
      FakeRecognition.instances.at(-1)?.onresult?.(
        speechEvent([
          ['my father fainted', true],
          ['partial', false],
        ]),
      ),
    )
    act(() => FakeRecognition.instances.at(-1)?.onresult?.(speechEvent([['', true]])))
    expect(screen.getByLabelText(/Situation, symptoms/)).toHaveValue('Help my father fainted')
    await userEvent.click(screen.getByRole('button', { name: 'Stop dictation' }))
    expect(screen.getByRole('button', { name: 'Dictate' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('stops showing listening when recognition errors', async () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition)
    renderWithLanguage(<WorkbenchHarness />)
    await userEvent.click(screen.getByRole('button', { name: 'Dictate' }))
    act(() => FakeRecognition.instances.at(-1)?.onerror?.())
    expect(screen.getByRole('button', { name: 'Dictate' })).toBeInTheDocument()
  })

  it('shares the device location, or explains when it is unavailable', async () => {
    type Success = (position: { coords: { latitude: number; longitude: number } }) => void
    type Failure = (error: { code: number }) => void
    const getCurrentPosition = vi.fn((success: Success, _failure?: Failure) =>
      success({ coords: { latitude: 12.97, longitude: 77.59 } }),
    )
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    })
    renderWithLanguage(<WorkbenchHarness />)
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    expect(screen.getByRole('button', { name: 'Location shared' })).toBeInTheDocument()

    getCurrentPosition.mockImplementation((_success: Success, failure?: Failure) =>
      failure?.({ code: 1 }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Location shared' }))
    expect(screen.getByText(/Location not available/)).toBeInTheDocument()
  })

  it('reports location as unavailable when the browser has no geolocation', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'geolocation')
    Reflect.deleteProperty(navigator, 'geolocation')
    renderWithLanguage(<WorkbenchHarness />)
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    expect(screen.getByText(/Location not available/)).toBeInTheDocument()
    if (descriptor) Object.defineProperty(navigator, 'geolocation', descriptor)
  })

  it('attaches and removes a photo and a voice note, and rejects an oversized voice note', async () => {
    renderWithLanguage(<WorkbenchHarness />)
    await userEvent.upload(
      screen.getByLabelText('Add photo'),
      new File(['img'], 'rx.jpg', { type: 'image/jpeg' }),
    )
    expect(await screen.findAllByText('Photo attached')).not.toHaveLength(0)
    await userEvent.upload(
      screen.getByLabelText('Add voice note'),
      new File(['audio'], 'note.webm', { type: 'audio/webm' }),
    )
    expect(await screen.findAllByText('Voice note attached')).not.toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Remove Photo attached' }))
    expect(screen.queryAllByText('Photo attached')).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Remove Voice note attached' }))
    const bigAudio = new File([new Uint8Array(1_100_000)], 'long.webm', { type: 'audio/webm' })
    await userEvent.upload(screen.getByLabelText('Add voice note'), bigAudio)
    expect(screen.getByRole('alert')).toHaveTextContent('That file is too large.')
  })

  it('returns focus to the matching picker after removing an attachment', async () => {
    renderWithLanguage(<WorkbenchHarness />)
    await userEvent.upload(
      screen.getByLabelText('Add voice note'),
      new File(['a'], 'n.ogg', { type: 'audio/ogg' }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Voice note attached' }))
    expect(screen.getByLabelText('Add voice note')).toHaveFocus()
  })

  it('shows an alert when a photo cannot be processed', async () => {
    const { downscalePhotoToJpeg } = await import('@/lib/client/mediaEncoding')
    vi.mocked(downscalePhotoToJpeg).mockRejectedValueOnce(new Error('bad image'))
    renderWithLanguage(<WorkbenchHarness />)
    fireEvent.change(screen.getByLabelText('Add photo'), {
      target: { files: [new File(['x'], 'x.heic')] },
    })
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('That file could not be used'),
    )
  })

  it('ignores an empty file selection', () => {
    renderWithLanguage(<WorkbenchHarness />)
    fireEvent.change(screen.getByLabelText('Add photo'), { target: { files: [] } })
    expect(screen.queryAllByText('Photo attached')).toHaveLength(0)
  })
})
