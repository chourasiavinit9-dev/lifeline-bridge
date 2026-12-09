// Shared test fixture builders for facts, plans and mocked fetch responses.
import type { BridgePlan, ExtractedFacts } from '@/lib/types/bridgeTypes'

export function buildFacts(overrides: Partial<ExtractedFacts> = {}): ExtractedFacts {
  return {
    medicines: [],
    symptoms: [],
    conditions: [],
    civicEvents: [],
    places: [],
    claims: [],
    summary: 'test summary',
    ...overrides,
  }
}

export function buildPlan(overrides: Partial<BridgePlan> = {}): BridgePlan {
  return {
    status: 'act',
    headline: 'Verified plan: act on these steps',
    safetyNet: 'If anyone is in danger, call 112.',
    domains: ['health'],
    facts: buildFacts({ medicines: ['Warfarin'] }),
    emergencies: [],
    actions: [
      { id: 'carry-medicine-list', rank: 1, kind: 'do', text: 'Keep this list.', evidenceIds: [] },
    ],
    evidence: [],
    ledger: [
      { stage: 'plan', label: 'Plan built', outcome: 'pass', source: 'LifeLine plan builder' },
    ],
    firstAid: [],
    handoffs: {},
    sourceText: 'Taking Warfarin daily',
    aiMode: 'gemini',
    isFromCache: false,
    isInjectionSuspected: false,
    createdAt: '2026-12-08T10:00:00.000Z',
    ...overrides,
  }
}

type RouteReply = { status?: number; body: unknown } | 'network-error'

/** Stubs global fetch, answering by the first matching URL fragment; unmatched URLs fail loudly. */
export function stubFetchByUrl(replies: Record<string, RouteReply>) {
  const fetchMock = vi.fn((input: string | URL | Request, _init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    const key = Object.keys(replies).find((fragment) => url.includes(fragment))
    const reply = key === undefined ? undefined : replies[key]
    if (reply === undefined) return Promise.reject(new Error(`unexpected fetch ${url}`))
    if (reply === 'network-error') return Promise.reject(new TypeError('fetch failed'))
    return Promise.resolve(Response.json(reply.body, { status: reply.status ?? 200 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** The URLs a stubbed fetch was asked for, in order. */
export function requestedUrls(fetchMock: ReturnType<typeof stubFetchByUrl>): URL[] {
  return fetchMock.mock.calls.map(
    ([input]) => new URL(input instanceof Request ? input.url : input),
  )
}

/** Silences structured log output in tests that exercise failure paths. */
export function silenceLogs() {
  vi.spyOn(process.stdout, 'write').mockReturnValue(true)
  vi.spyOn(process.stderr, 'write').mockReturnValue(true)
}
