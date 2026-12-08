// Behaviour that depends on the browser: the service worker, saved language, dictation and photo size limits.
import { act, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InputWorkbench } from '@/components/workbench/InputWorkbench'
import { useLanguage } from '@/hooks/useLanguage'
import { useOfflineSupport } from '@/hooks/useOfflineSupport'
import { useWorkbench } from '@/hooks/useWorkbench'
import { MAX_IMAGE_BYTES } from '@/lib/constants/limits'
import { renderWithLanguage } from '../support/renderWithLanguage'

vi.mock('@/lib/client/mediaEncoding', () => ({
  blobToBase64: vi.fn(() => Promise.resolve('BASE64DATA')),
  downscalePhotoToJpeg: vi.fn((file: Blob) => Promise.resolve(file)),
  renderExamplePrescription: vi.fn(() => Promise.resolve(new Blob(['png']))),
}))

function Workbench() {
  const { language } = useLanguage()
  return <InputWorkbench workbench={useWorkbench(language)} />
}

interface HeardEvent {
  resultIndex: number
  results: unknown[]
}

describe('service worker', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker')
  })

  it('is registered in production and a failed registration is swallowed', async () => {
    const register = vi.fn(() => Promise.reject(new Error('blocked')))
    Object.defineProperty(navigator, 'serviceWorker', { value: { register }, configurable: true })
    vi.stubEnv('NODE_ENV', 'production')
    renderHook(() => useOfflineSupport())
    await act(() => Promise.resolve())
    expect(register).toHaveBeenCalledWith('/sw.js')
  })
})

describe('saved language', () => {
  it('is restored from storage on the next visit', async () => {
    vi.resetModules()
    window.localStorage.setItem('lifeline:language', 'hi')
    const freshStore = await import('@/lib/client/languageStore')
    expect(freshStore.getLanguageSnapshot()).toBe('hi')
  })
})

describe('workbench input', () => {
  it('starts an empty box with the first dictated phrase and appends the next', async () => {
    const heard: ((event: HeardEvent) => void)[] = []
    vi.stubGlobal(
      'SpeechRecognition',
      class {
        set onresult(listener: (event: HeardEvent) => void) {
          heard.push(listener)
        }
        start = vi.fn()
        stop = vi.fn()
      },
    )
    renderWithLanguage(<Workbench />)
    await userEvent.click(screen.getByRole('button', { name: 'Dictate' }))
    const say = (transcript: string) =>
      act(() =>
        heard[0]?.({
          resultIndex: 0,
          results: [Object.assign([{ transcript }], { isFinal: true })],
        }),
      )
    say('chest pain')
    expect(screen.getByRole('textbox')).toHaveValue('chest pain')
    say('since morning')
    expect(screen.getByRole('textbox')).toHaveValue('chest pain since morning')
  })

  it('rejects a photo that is still too large after downscaling', async () => {
    renderWithLanguage(<Workbench />)
    const hugePhoto = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'big.jpg', {
      type: 'image/jpeg',
    })
    await userEvent.upload(screen.getByLabelText('Add photo'), hugePhoto)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove Photo attached' })).not.toBeInTheDocument()
  })
})
