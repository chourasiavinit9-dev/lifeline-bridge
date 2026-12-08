// Renders UI under the real LanguageProvider and runs axe with the WCAG 2.2 AA rule set.
import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'
import { axe } from 'vitest-axe'
import { LanguageProvider } from '@/hooks/useLanguage'

export function renderWithLanguage(ui: ReactElement): RenderResult {
  return render(ui, { wrapper: LanguageProvider })
}

/** Returns axe violations for the container (colour contrast is checked in the real browser by Playwright). */
export async function findAxeViolations(container: Element) {
  const axeReport = await axe(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  })
  return axeReport.violations
}

/** A fetch stub answering JSON per URL path, for components that call the API. */
export function stubJsonFetch(replies: Record<string, { status?: number; body: unknown }>) {
  const fetchMock = vi.fn((input: string | URL | Request, _init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    const reply = replies[url]
    if (!reply) return Promise.reject(new TypeError('offline'))
    return Promise.resolve(Response.json(reply.body, { status: reply.status ?? 200 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
