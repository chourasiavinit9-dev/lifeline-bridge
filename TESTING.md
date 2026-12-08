# Testing

Real output of the latest full run is in [test-results.txt](test-results.txt).

## Commands

```bash
npm run format:check     # Prettier
npm run lint             # ESLint, --max-warnings 0
npm run typecheck        # tsc --noEmit (strict)
npm run knip             # unused files, exports, dependencies
npm run test:coverage    # Vitest: node + jsdom projects, thresholds 95% on statements/branches/functions/lines
npm run build
PW_CHANNEL=chrome npm run test:e2e   # Playwright against `next start` + a local fake of every external API
npm audit --audit-level=high
```

CI ([ci.yml](.github/workflows/ci.yml)) runs all of these on every push to `main` and on pull requests, with Chrome.

## Results (latest local run, 8 December 2026)

| Suite                                                                              | Result                                                                                                   |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Unit + component (Vitest)                                                          | **288 tests in 32 files, all passing**                                                                   |
| Coverage (all of `src` except `layout.tsx`, `page.tsx`, `manifest.ts`, `proxy.ts`) | statements 99.55%, **branches 98.24%**, functions 99.11%, lines 99.85%                                   |
| End-to-end (Playwright, Chrome)                                                    | **57 tests, all passing**                                                                                |
| axe (Chrome, WCAG 2.2 AA tags)                                                     | 0 violations at 320, 390, 820, 1280, 1920 px and landscape 844 × 390, on home and all four result states |
| Lint / typecheck / knip / audit                                                    | 0 warnings / 0 errors / nothing unused / 0 vulnerabilities                                               |

## Suite map

| Area                                                    | What is tested                                                                                                                                                                                                                                                                                   | File                                                                                                                                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route wrapper                                           | success, 415 content type, 413 size (declared and streamed), invalid JSON, field-level 400, 429 with `Retry-After`, generic 500 with no leaked text, GET query validation                                                                                                                        | [secureRoute.test.ts](tests/unit/server/secureRoute.test.ts), [requestBody.test.ts](tests/unit/server/requestBody.test.ts), [rateLimiter.test.ts](tests/unit/server/rateLimiter.test.ts) |
| `/api/bridge`                                           | emergency plan, degraded plan, civic plan at a location, media rejected, photo-only, validation, content type, size, rate limit                                                                                                                                                                  | [bridgeRoute.test.ts](tests/unit/api/bridgeRoute.test.ts)                                                                                                                                |
| Gemini                                                  | request shape (fenced text, inline media, JSON schema), invalid output, 503/429/401/403/400, timeout, network                                                                                                                                                                                    | [geminiClient.test.ts](tests/unit/server/geminiClient.test.ts)                                                                                                                           |
| Model fallback                                          | first-model success, retry with backoff, next model, all busy, never retrying fatal errors, env model list                                                                                                                                                                                       | [modelFallback.test.ts](tests/unit/server/modelFallback.test.ts)                                                                                                                         |
| Pipeline with AI                                        | act, emergency from audio text, AI can't downgrade, injection → review, low confidence → review, **cache hit**, AI failure → degraded, no key, media rejection, merging                                                                                                                          | [bridgeServiceWithAi.test.ts](tests/unit/server/bridgeServiceWithAi.test.ts)                                                                                                             |
| Prompt safety and media                                 | sanitising, injection patterns (English and Hindi), fence neutralising, nine magic-byte types, size cap, LRU                                                                                                                                                                                     | [geminiSafetyAndMedia.test.ts](tests/unit/server/geminiSafetyAndMedia.test.ts)                                                                                                           |
| Emergency rules                                         | all nine rules, Hindi and Hinglish, two-group rule, negation, heat stroke ≠ stroke, merge only adds                                                                                                                                                                                              | [emergencyRules.test.ts](tests/unit/domain/emergencyRules.test.ts)                                                                                                                       |
| Verification sources (mocked fetch, including failures) | Open-Meteo, USGS, Fact Check, Overpass; civic checks with and without location; domain routing                                                                                                                                                                                                   | [externalClients.test.ts](tests/unit/server/externalClients.test.ts), [verification.test.ts](tests/unit/server/verification.test.ts)                                                     |
| Domain logic                                            | drug interactions and duplicates, IMD/CPCB thresholds, hazard evidence, NDMA guidance, fact-check evidence, extractor, plan status and ranking, first aid, FHIR, CAP, Open311, SOS message, nearby parsing                                                                                       | `tests/unit/domain/*`                                                                                                                                                                    |
| Packet                                                  | sign, verify, tamper (payload, signature, length), invalid payload, missing secret, verify route                                                                                                                                                                                                 | [handoffAndNearbyServer.test.ts](tests/unit/server/handoffAndNearbyServer.test.ts)                                                                                                       |
| Nearby route                                            | distance-sorted places, cache hit, Overpass down → `isUnavailable`, validation                                                                                                                                                                                                                   | same file                                                                                                                                                                                |
| Dictionary                                              | identical key sets, no empty strings, Hindi really in Devanagari                                                                                                                                                                                                                                 | [dictionaryAndExamples.test.ts](tests/unit/domain/dictionaryAndExamples.test.ts)                                                                                                         |
| Components (Testing Library + vitest-axe)               | every status by role and label with axe, focus on result heading, live region, alert, nearby states, Listen supported/unsupported, SOS copy/share, highlights (focus, hover, click), timeline, handoffs and QR, workbench (dictation, location, uploads, errors), app shell, Hindi, offline card | `tests/ui/*`                                                                                                                                                                             |
| E2E                                                     | happy path, AI-down, 503 fallback, emergency, photo, voice note, nearby + SOS links, Hindi, highlights, timeline sources, Listen shown/hidden, keyboard-only, offline card, security headers, API contracts, axe across viewports and states                                                     | `tests/e2e/*`                                                                                                                                                                            |

No test asserts on a literal alone. Every test calls real code or renders a real component. Test names describe behaviour.

## How external services are faked

- **Unit tests:** `fetch` is stubbed per URL ([fixtures.ts](tests/support/fixtures.ts)), and `@google/genai` or `callGeminiModel` is mocked with `vi.mock`.
- **E2E:** [fakeExternalApis.mjs](tests/e2e/support/fakeExternalApis.mjs) serves Gemini, Open-Meteo, USGS, Fact Check and Overpass. The app reaches it through `EXTERNAL_API_BASE_URL_OVERRIDE`. Markers in the text (`[overload]`, `[ai-down]`) make the fake Gemini return 503 or 500, so the real fallback code runs. Map tiles are blocked in the browser. Each test gets its own client address, so per-client rate limits behave as they would for separate people.

## What is not covered

| Gap                                                   | Why                                                | How to check                                            |
| ----------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------- |
| Real Gemini output quality                            | CI must not call Gemini or spend a key             | Run `npm run smoke:live` locally with your key (below)  |
| Real Open-Meteo, USGS, Fact Check, Overpass responses | Same; only their schemas are tested                | The live site check in Step 8 below                     |
| Real Web Speech recognition and voices                | Browsers need a microphone and OS voices           | Manual check in [ACCESSIBILITY.md](ACCESSIBILITY.md)    |
| Screen readers and real phones                        | Not automatable here                               | Manual template in [ACCESSIBILITY.md](ACCESSIBILITY.md) |
| Multi-instance rate limiting                          | Limiter is in memory per instance by design        | Documented in [SECURITY.md](SECURITY.md)                |
| `layout.tsx`, `page.tsx`, `manifest.ts`, `proxy.ts`   | Framework entry files; excluded from unit coverage | Covered by E2E (security headers, every page test)      |

## Live smoke test (real Gemini)

`npm run smoke:live [baseUrl]` posts five real examples (medicine list, Hindi chest pain, flood at a location, viral forward, prompt injection) to a running server and prints status, AI mode, evidence and the extraction ledger line. It never prints keys.

```bash
npm run build && npm run start   # with GEMINI_API_KEY in .env.local
npm run smoke:live
```

**Status: not yet run.** The developer environment for this build had no Gemini key. The redacted output goes in `docs/live-smoke-output.txt` once it has been run.

## Live deployment check

Real Chrome against https://lifeline-bridge.vercel.app on 8 December 2026, before the Gemini and Fact Check keys were added in Vercel (so the AI path ran in degraded mode). Script output, unedited:

```
PASS  /api/health — isAiConfigured=false isFactCheckConfigured=false
PASS  home loads with h1
PASS  text example (medicine list) — status="AI UNAVAILABLE NEEDS REVIEW", interaction warnings shown=true
PASS  timeline extraction line — AI not configured: facts found with curated keyword rules only
PASS  photo upload — HTTP 200 status=degraded aiMode=rules medicines=[]
PASS  nearby help — isUnavailable=true places=0
PASS  nearby UI message —  / Searching OpenStreetMap…
PASS  SOS links — wa.me ok, sms ok, contains location=true
PASS  offline card — emergency numbers shown, last plan shown=true
PASS  browser console errors
```

Also checked with `curl`: the CSP nonce, `X-Frame-Options: DENY` and `Permissions-Policy` headers are present on production, and a flood report at Mumbai's coordinates was verified against the live Open-Meteo forecast ("0.0 mm rain expected today: below heavy").

**Nearby help on production returned `isUnavailable: true`.** Production logs show every public Overpass instance failing at that time: `overpass-api.de` answered HTTP 502 "at capacity" (also after the 1 s retry), and both mirrors returned error pages. The app behaved as designed: the card tells the person to call 112. Re-check when Overpass recovers.

**Still to verify after the keys are added:** Gemini extraction (text, photo and voice), the 503 fallback on real models, and Fact Check results. These need a redeploy once the keys are set.
