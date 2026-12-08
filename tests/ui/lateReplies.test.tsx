// Answers that arrive late must never overwrite newer state. Each test releases the replies by hand, in order.
import { act, renderHook, waitFor } from '@testing-library/react'
import { LanguageProvider, useLanguage } from '@/hooks/useLanguage'
import { useNearbyHelp } from '@/hooks/useNearbyHelp'
import { useOfflineSupport } from '@/hooks/useOfflineSupport'
import { loadLastPlan } from '@/lib/client/lastPlanStorage'
import { loadDictionary, type Dictionary } from '@/lib/i18n/dictionary'
import type * as DictionaryModule from '@/lib/i18n/dictionary'
import { DICTIONARY_EN } from '@/lib/i18n/dictionaryEn'
import { DICTIONARY_HI } from '@/lib/i18n/dictionaryHi'
import type { BridgePlan } from '@/lib/types/bridgeTypes'
import { buildEmergencyPlan } from '../support/uiFixtures'

vi.mock('@/lib/client/lastPlanStorage', () => ({ loadLastPlan: vi.fn(), saveLastPlan: vi.fn() }))
vi.mock('@/lib/i18n/dictionary', async (importOriginal) => ({
  ...(await importOriginal<typeof DictionaryModule>()),
  loadDictionary: vi.fn(),
}))

/** A promise the test resolves when it chooses to. */
function createGate<TValue>() {
  const resolvers: ((value: TValue) => void)[] = []
  const promise = new Promise<TValue>((resolve) => resolvers.push(resolve))
  return { promise, open: (value: TValue) => resolvers[0]?.(value) }
}

/** Lets every pending promise callback and React update run. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))

const nearbyReply = (name: string) =>
  Response.json({
    places: [
      {
        id: name,
        name,
        category: 'hospital',
        latitude: 1,
        longitude: 1,
        distanceKm: 1,
        callNumber: '108',
        isOwnPhone: false,
        directionsUrl: 'https://www.openstreetmap.org/',
      },
    ],
    isUnavailable: false,
    isFromCache: false,
    isStale: false,
  })

describe('late replies are ignored', () => {
  it('keeps the newest nearby places when an older lookup answers afterwards', async () => {
    const gates = [createGate<Response>(), createGate<Response>()]
    let calls = 0
    const fetchMock = vi.fn(() => gates[calls++]?.promise)
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(({ coordinates }) => useNearbyHelp(coordinates), {
      initialProps: { coordinates: { latitude: 1, longitude: 1 } },
    })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    rerender({ coordinates: { latitude: 2, longitude: 2 } })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    gates[1]?.open(nearbyReply('Newer Hospital'))
    await waitFor(() => expect(result.current.phase).toBe('ready'))
    const olderReply = nearbyReply('Older Hospital')
    gates[0]?.open(olderReply)
    await waitFor(() => expect(olderReply.bodyUsed).toBe(true))
    await settle()
    expect(result.current).toMatchObject({ phase: 'ready', places: [{ name: 'Newer Hospital' }] })
  })

  it('stays in English when the Hindi dictionary arrives after switching back', async () => {
    const hindi = createGate<Dictionary>()
    vi.mocked(loadDictionary).mockImplementation((language) =>
      language === 'hi' ? hindi.promise : Promise.resolve(DICTIONARY_EN),
    )
    const { result } = renderHook(() => useLanguage(), { wrapper: LanguageProvider })
    act(() => result.current.setLanguage('hi'))
    act(() => result.current.setLanguage('en'))
    hindi.open(DICTIONARY_HI)
    await settle()
    expect(result.current.t('bridgeIt')).toBe(DICTIONARY_EN.bridgeIt)
    expect(document.documentElement.lang).toBe('en')
  })

  it('drops a saved plan that finishes loading after the connection returns', async () => {
    const stored = createGate<BridgePlan | null>()
    vi.mocked(loadLastPlan).mockReturnValue(stored.promise)
    const isOnline = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const { result } = renderHook(() => useOfflineSupport())
    expect(result.current.isOffline).toBe(true)
    isOnline.mockReturnValue(true)
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    stored.open(buildEmergencyPlan())
    await settle()
    expect(result.current).toEqual({ isOffline: false, lastPlan: null })
  })
})
