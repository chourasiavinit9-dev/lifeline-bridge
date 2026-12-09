// GET /api/health reports configuration without exposing keys.
import { GET } from '@/app/api/health/route'

describe('GET /api/health', () => {
  it('reports status and configuration flags without exposing keys', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'secret-gemini-value')
    vi.stubEnv('FACT_CHECK_API_KEY', '')
    vi.stubEnv('TOMTOM_API_KEY', 'secret-tomtom-value')
    const response = await GET(new Request('http://localhost/api/health'))
    const text = await response.text()
    const body = JSON.parse(text)
    expect(response.status).toBe(200)
    expect(body).toMatchObject({ status: 'ok', isAiConfigured: true, isFactCheckConfigured: false })
    expect(body.isTrafficConfigured).toBe(true)
    expect(text).not.toContain('secret-tomtom-value')
    expect(text).not.toContain('secret-gemini-value')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('x-request-id')).toBeTruthy()
  })
})
