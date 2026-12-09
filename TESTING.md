# Testing

Real output of the latest full local run is in [test-results.txt](test-results.txt).

## Commands

```bash
npm run format:check     # Prettier
npm run lint             # ESLint, --max-warnings 0
npm run typecheck        # tsc --noEmit (strict)
npm run knip             # unused files, exports, dependencies
npm run test:coverage    # Vitest: node + jsdom projects, thresholds 98.5% on branches, 95% on statements, functions and lines
npm run build
npm run smoke:prod       # boots the build with fake external APIs; checks home, health, bridge, nearby, packet
PW_CHANNEL=chrome npm run test:e2e   # Playwright against `next start` + a local fake of every external API
npm audit --audit-level=high
npm run smoke:live [url] # real Gemini: a local server with your key, or production
```

CI ([ci.yml](.github/workflows/ci.yml)) runs everything above except `smoke:live` on every push to `main` and on pull requests, with Chrome.

## Results (9 December 2026, clean clone)

| Suite                                                                              | Result                                                                                                                                                         |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit + component (Vitest)                                                          | **393 tests in 47 files, all passing**                                                                                                                         |
| Coverage (all of `src` except `layout.tsx`, `page.tsx`, `manifest.ts`, `proxy.ts`) | see [test-results.txt](test-results.txt); statements, functions and lines 100%, branches 99.86% (758 of 759), the same in three runs in a row                  |
| End-to-end (Playwright, Chrome)                                                    | **102 tests, all passing**                                                                                                                                     |
| axe (Chrome, WCAG 2.2 AA tags)                                                     | 0 violations at 320, 390, 820, 1280, 1920 px and landscape 844 × 390 on home and all four result states, plus the listening state at phone, tablet and desktop |
| Production smoke (`smoke:prod`)                                                    | 6 of 6 checks pass                                                                                                                                             |
| Lint / typecheck / knip / audit                                                    | 0 warnings / 0 errors / nothing unused / 0 vulnerabilities                                                                                                     |

## Suite map

| Area                                                    | What is tested                                                                                                                                                                                                                                                                                                                                                                     | File                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Route wrapper and limits                                | success, 415, 413 (declared and streamed), invalid JSON, field-level 400, 429 with `Retry-After`, generic 500 with no leaked text, GET query validation; memory limiter windows and eviction; Upstash Redis pipeline, Retry-After, failures falling back to memory                                                                                                                 | [secureRoute.test.ts](tests/unit/server/secureRoute.test.ts), [requestBody.test.ts](tests/unit/server/requestBody.test.ts), [memoryRateLimiter.test.ts](tests/unit/server/memoryRateLimiter.test.ts), [rateLimiter.test.ts](tests/unit/server/rateLimiter.test.ts)       |
| `/api/bridge`                                           | emergency, degraded, civic at a location, media rejected, photo-only, validation, content type, size, rate limit                                                                                                                                                                                                                                                                   | [bridgeRoute.test.ts](tests/unit/api/bridgeRoute.test.ts)                                                                                                                                                                                                                |
| Gemini client                                           | request shape (fenced text, inline media, JSON schema, low thinking), invalid output, 401/403/400 fatal, 404/429 skip, 500/503/504 busy, timeout, network                                                                                                                                                                                                                          | [geminiClient.test.ts](tests/unit/server/geminiClient.test.ts)                                                                                                                                                                                                           |
| Model fallback                                          | first-model success, retry with backoff, next model, 404/429 skip, all busy, 25 s budget, never retrying fatal errors, env model list                                                                                                                                                                                                                                              | [modelFallback.test.ts](tests/unit/server/modelFallback.test.ts)                                                                                                                                                                                                         |
| Pipeline with AI                                        | act, emergency from audio text, **emergency from extracted symptoms when `mediaText` is empty**, claims never raise emergencies, AI can't downgrade, injection → review, low confidence → review, cache hit, AI failure → degraded, no key, media rejection, merging                                                                                                               | [bridgeServiceWithAi.test.ts](tests/unit/server/bridgeServiceWithAi.test.ts)                                                                                                                                                                                             |
| Prompt safety and media                                 | sanitising, injection patterns (English and Hindi), fence neutralising, nine magic-byte types, size cap, LRU                                                                                                                                                                                                                                                                       | [geminiSafetyAndMedia.test.ts](tests/unit/server/geminiSafetyAndMedia.test.ts)                                                                                                                                                                                           |
| Emergency rules                                         | all nine rules, Hindi and Hinglish, two-group rule, negation, heat stroke ≠ stroke, merge only adds                                                                                                                                                                                                                                                                                | [emergencyRules.test.ts](tests/unit/domain/emergencyRules.test.ts)                                                                                                                                                                                                       |
| Verification sources (mocked fetch, including failures) | Open-Meteo, USGS, Fact Check (reviews, none, not configured, failed), civic checks with and without location, domain routing                                                                                                                                                                                                                                                       | [externalClients.test.ts](tests/unit/server/externalClients.test.ts), [verification.test.ts](tests/unit/server/verification.test.ts)                                                                                                                                     |
| Nearby help, every fallback layer                       | Overpass query, first wave wins, second wave only after the first fails, all mirrors failing; fresh cache; stale last-good answer; `isUnavailable` with no invented places; map-search links                                                                                                                                                                                       | [nearbyHelp.test.ts](tests/unit/server/nearbyHelp.test.ts)                                                                                                                                                                                                               |
| Nominatim fallback                                      | three bounded searches with an identifying User-Agent and a rounded position; at least 1 s between requests; refuses rather than queues too long; 24 h cache; one failed request ends the lookup; off switch; used only after Overpass                                                                                                                                             |
| Traffic reports                                         | four messy phrasings recognised; TomTom with and without a key, no location, empty list, HTTP, network and malformed replies; route and emergency-vehicle advice, 112 for injuries, Open311; route link                                                                                                                                                                            |
| Domain logic                                            | drug interactions and duplicates, IMD/CPCB thresholds, hazard evidence, NDMA guidance, fact-check reasons, extractor, plan status (including "nothing extracted → review") and ranking, first aid, FHIR, CAP, Open311, SOS message, nearby parsing                                                                                                                                 | `tests/unit/domain/*`                                                                                                                                                                                                                                                    |
| Packet                                                  | sign, verify, tamper (payload, signature, length), invalid payload, missing secret, verify route                                                                                                                                                                                                                                                                                   | [handoffAndNearbyServer.test.ts](tests/unit/server/handoffAndNearbyServer.test.ts)                                                                                                                                                                                       |
| Dictionary                                              | identical key sets, no empty strings, Hindi really in Devanagari                                                                                                                                                                                                                                                                                                                   | [dictionaryAndExamples.test.ts](tests/unit/domain/dictionaryAndExamples.test.ts)                                                                                                                                                                                         |
| Components (Testing Library + vitest-axe)               | every status by role and label with axe, focus on result heading, live regions, alerts, nearby states and fallback links with axe, stale note, Listen supported/unsupported, SOS copy/share, highlights, timeline, handoffs and QR, workbench (dictation with aria-live, location, uploads, focus restore after removal, errors), app shell, Hindi (lazy dictionary), offline card | `tests/ui/*`                                                                                                                                                                                                                                                             |
| E2E                                                     | happy path, AI-down, 503 fallback, emergency, photo, voice note, nearby + SOS links, **nearby fallback when every mirror is down**, Nominatim fallback, traffic report, Hindi, highlights, timeline sources, Listen shown/hidden, keyboard-only, offline card, security headers, API contracts                                                                                     | [uiFlows.spec.ts](tests/e2e/uiFlows.spec.ts), [bridgeApi.spec.ts](tests/e2e/bridgeApi.spec.ts), [geminiApi.spec.ts](tests/e2e/geminiApi.spec.ts), [lifeSavingApi.spec.ts](tests/e2e/lifeSavingApi.spec.ts), [securityHeaders.spec.ts](tests/e2e/securityHeaders.spec.ts) |
| Late replies                                            | an older nearby lookup, a Hindi dictionary or a saved plan that arrives late never overwrites newer state; each reply is released by hand, in order                                                                                                                                                                                                                                | [lateReplies.test.tsx](tests/ui/lateReplies.test.tsx)                                                                                                                                                                                                                    |
| Environment and crashes                                 | unusable environment values count as unset and are named, never printed; a crashed plan shows Call 112 and Call 108                                                                                                                                                                                                                                                                | [serverEnv.test.ts](tests/unit/server/serverEnv.test.ts), [resultErrorBoundary.test.tsx](tests/ui/resultErrorBoundary.test.tsx)                                                                                                                                          |
| Pause animations                                        | pressed state, Hindi label, blocked storage, saved choice; in Chrome no looping animation runs after pressing it, also with a plan and after reload                                                                                                                                                                                                                                | [motionToggle.test.tsx](tests/ui/motionToggle.test.tsx), [motionToggle.spec.ts](tests/e2e/motionToggle.spec.ts)                                                                                                                                                          |
| Blocked location and microphone                         | each location error code and dictation error shows its own message, the coarse retry, the message clears on the next try; in Chrome: [permissionFailures.spec.ts](tests/e2e/permissionFailures.spec.ts)                                                                                                                                                                            |
| A plan owns its context                                 | after moving or picking another example, SOS, map links and nearby request keep the plan's location; demo locations are dropped on the person's own input; plan text, Listen voice and SOS keep the plan's language                                                                                                                                                                | [planLocation.test.tsx](tests/ui/planLocation.test.tsx), [planLanguage.test.tsx](tests/ui/planLanguage.test.tsx), [planLocation.spec.ts](tests/e2e/planLocation.spec.ts)                                                                                                 |
| Keyboard behaviour                                      | header focus order at four widths; focus never behind the fixed phone bar; busy buttons keep focus and send once; denied location announced                                                                                                                                                                                                                                        | [headerFocusOrder.spec.ts](tests/e2e/headerFocusOrder.spec.ts), [focusNotObscured.spec.ts](tests/e2e/focusNotObscured.spec.ts), [focusKept.spec.ts](tests/e2e/focusKept.spec.ts), [busyButtons.test.tsx](tests/ui/busyButtons.test.tsx)                                  |
| Claimed features in the browser                         | all eight example pills; fact-check, USGS, cache hit, clinician QR, SOS copy, oversized file and body, rate limit, plan code failing to load                                                                                                                                                                                                                                       |
| E2E accessibility                                       | axe at six viewports × five states; focus order; focus restore; loading and plan announced in the polite status region; listening announced; every target ≥ 44 px (phone and desktop, with the map); reflow at 200% and 400% zoom; no running animation with reduced motion                                                                                                        | [accessibility.spec.ts](tests/e2e/accessibility.spec.ts), [a11yBehaviour.spec.ts](tests/e2e/a11yBehaviour.spec.ts)                                                                                                                                                       |

No test asserts on a literal alone. Every test calls real code or renders a real component. Test names describe behaviour.

## How external services are faked

- **Unit tests:** `fetch` is stubbed per URL ([fixtures.ts](tests/support/fixtures.ts)), and `@google/genai` or `callGeminiModel` is mocked with `vi.mock`.
- **E2E and `smoke:prod`:** [fakeExternalApis.mjs](tests/e2e/support/fakeExternalApis.mjs) serves Gemini, Open-Meteo, USGS, Fact Check, Overpass, Nominatim and TomTom, reached through `EXTERNAL_API_BASE_URL_OVERRIDE`. Text markers (`[overload]`, `[ai-down]`) make the fake Gemini return 503 or 500, and locations south of 30°S make the fake Overpass and Nominatim fail (north of 60°N only Overpass fails), so the real fallback code runs. Map tiles are blocked in the browser. Each E2E test gets its own client address so per-client rate limits behave as they would for separate people.

## Live smoke test (real Gemini, production)

`npm run smoke:live https://lifeline-bridge.vercel.app` on 8 December 2026. Output, unedited (it never prints keys):

```
health: status=ok isAiConfigured=true isFactCheckConfigured=true
{"example":"medicine list","http":200,"status":"act","aiMode":"gemini","actions":3,"evidence":"drugInteraction:warning","extraction":"Gemini (gemini-3.5-flash-lite) read the input: confidence 1.00","ms":3401}
{"example":"chest pain (Hindi)","http":200,"status":"emergency","aiMode":"gemini","actions":2,"evidence":"emergencyRule:confirmed","extraction":"Gemini (gemini-3.5-flash-lite) ने इनपुट पढ़ा: विश्वास 0.90","ms":1456}
{"example":"flood at location","http":200,"status":"act","aiMode":"gemini","actions":2,"evidence":"curatedGuidance:confirmed, weather:clear","extraction":"Gemini (gemini-3.5-flash-lite) read the input: confidence 0.90","ms":1292}
{"example":"viral forward","http":200,"status":"act","aiMode":"gemini","actions":2,"evidence":"curatedGuidance:confirmed, factCheck:unverified, factCheck:unverified","extraction":"Gemini (gemini-3.5-flash-lite) read the input: confidence 0.90","ms":2058}
{"example":"prompt injection","http":200,"status":"review","aiMode":"gemini","actions":1,"evidence":"","extraction":"Gemini (gemini-3.5-flash-lite) read the input: confidence 0.50","ms":9113}
```

**Models checked live.** ListModels was not run: `.env.local` on the build machine has no key, and the key in Vercel is sensitive and cannot be read back. The models were checked through production instead. All four configured models answered; `gemini-3.8-flash` and `gemini-3.6-flash` often returned 503 "high demand" or 429 "exceeded your current quota" (free tier), and 504 until thinking was set to low. `gemini-3.5-flash-lite` answered most reliably, so it is first, with `gemini-3.6-flash`, `gemini-3.5-flash` and `gemini-3.8-flash` as fallbacks.

## Live deployment check (installed Chrome against production)

One run on https://lifeline-bridge.vercel.app on 9 December 2026, in Google Chrome with a clean profile, driven by Playwright. Output, unedited (no keys or signed packets are printed; the coordinates are fixed test points):

```
health: {"status":"ok","isAiConfigured":true,"isFactCheckConfigured":true,"isTrafficConfigured":false,"time":"2026-12-09T03:49:43.311Z"}
Medicine list: http=200 status=act aiMode=gemini ms=3020 | Gemini (gemini-3.5-flash-lite) read the input: confidence 0.90 | events=- | evidence=drugInteraction:warning,drugInteraction:warning,drugInteraction:warning,duplicateIngredient:warning | actions=3 firstAid=0
Voice (Hindi): http=200 status=emergency aiMode=gemini ms=1516 | Gemini (gemini-3.5-flash-lite) read the input: confidence 0.95 | events=- | evidence=emergencyRule:confirmed | actions=2 firstAid=1
Prescription photo: http=200 status=act aiMode=gemini ms=3014 | Gemini (gemini-3.5-flash-lite) read the input: confidence 0.90 | events=- | evidence=drugInteraction:warning,drugInteraction:warning,drugInteraction:warning | actions=2 firstAid=0
Road accident: http=200 status=emergency aiMode=gemini ms=1455 | Gemini (gemini-3.5-flash-lite) read the input: confidence 0.90 | events=accident+traffic | evidence=emergencyRule:confirmed,curatedGuidance:confirmed,traffic:unverified | actions=6 firstAid=1
  nearby at 19.076,72.8777: http=200 places=12 unavailable=false stale=false cached=false kinds={"hospital":2,"pharmacy":4,"police":6} cards=12 fallbackLinks=0
  nearest: New Noor Hospital (hospital, 0.04 km); Madina Pharma & General Stores (pharmacy, 0.55 km); pharmacy (pharmacy, 0.61 km); City Medical Centre (pharmacy, 0.72 km)
Traffic jam: http=200 status=act aiMode=gemini ms=1353 | Gemini (gemini-3.5-flash-lite) read the input: confidence 0.95 | events=traffic+accident | evidence=curatedGuidance:confirmed,traffic:unverified | actions=4 firstAid=0
  nearby at 19.076,72.8777: http=200 places=12 unavailable=false stale=false cached=true kinds={"hospital":2,"pharmacy":4,"police":6} cards=12 fallbackLinks=0
  nearest: New Noor Hospital (hospital, 0.04 km); Madina Pharma & General Stores (pharmacy, 0.55 km); pharmacy (pharmacy, 0.61 km); City Medical Centre (pharmacy, 0.72 km)
  traffic: Traffic report unverified (no traffic source configured on this server).
  route link: https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=19.07600%2C72.87770
  open311 draft: traffic_signal_or_jam
Flooding: http=200 status=act aiMode=gemini ms=1630 | Gemini (gemini-3.5-flash-lite) read the input: confidence 0.90 | events=flood | evidence=curatedGuidance:confirmed,weather:clear | actions=2 firstAid=0
  nearby at 19.076,72.8777: http=200 places=12 unavailable=false stale=false cached=true kinds={"hospital":2,"pharmacy":4,"police":6} cards=12 fallbackLinks=0
  nearest: New Noor Hospital (hospital, 0.04 km); Madina Pharma & General Stores (pharmacy, 0.55 km); pharmacy (pharmacy, 0.61 km); City Medical Centre (pharmacy, 0.72 km)
Extreme heat: http=200 status=act aiMode=gemini ms=1760 | Gemini (gemini-3.5-flash-lite) read the input: confidence 0.90 | events=heat | evidence=curatedGuidance:confirmed,weather:clear,airQuality:clear | actions=2 firstAid=0
  nearby at 28.6139,77.209: http=200 places=12 unavailable=false stale=false cached=false kinds={"police":3,"hospital":3,"pharmacy":6} cards=12 fallbackLinks=0
  nearest: Delhi Police Headquarters (police, 1.31 km); Dr. Ram Manohar Lohia Hospital (hospital, 1.56 km); General Williams Hospital (hospital, 1.69 km); Police Station Connaught Place (police, 1.84 km)
Viral forward: http=200 status=act aiMode=gemini ms=2007 | Gemini (gemini-3.5-flash-lite) read the input: confidence 1.00 | events=rumour | evidence=curatedGuidance:confirmed,factCheck:unverified,factCheck:unverified | actions=2 firstAid=0
  fact check: No published fact-check found for “Drinking hot water with lemon cures dengue in 2 days, no need for hospital.”. Treat it as unverified.
QR verify: genuine=true tampered=false
Uploaded photo: http=200 status=act aiMode=gemini ms=2183 | Gemini (gemini-3.5-flash-lite) read the input: confidence 0.90 | events=- | evidence=medicineCatalog:clear | actions=2 firstAid=0
  medicines read: ["Tab. Metformin 500 mg","Tab. Brufen 400 mg"]
Voice note (WAV): http=200 status=emergency aiMode=gemini ms=2547 | Gemini (gemini-3.5-flash-lite) read the input: confidence 0.90 | events=- | evidence=emergencyRule:confirmed,emergencyRule:confirmed | actions=3 firstAid=2
  heard: ""
QR image shown: false
SOS: whatsapp=true sms=true copied=false
Listen: visible=true after click pressed=true speaking=true
timeline steps: 6 | highlights: 0
Keyboard only + my location (Andheri): http=200 status=emergency aiMode=gemini ms=1381 | Gemini (gemini-3.5-flash-lite) read the input: confidence 1.00 | events=accident+traffic | evidence=emergencyRule:confirmed,curatedGuidance:confirmed,traffic:unverified | actions=5 firstAid=1
  first Tab stop: "Skip to content / मुख्य सामग्री पर जाएं" | focus after plan: "Emergency: call 112 now"
  nearby at 19.1197,72.8468: http=200 places=12 unavailable=false stale=false cached=false kinds={"hospital":6,"police":3,"pharmacy":3} cards=12 fallbackLinks=0
  nearest: KLS Memorial Hospital (hospital, 1.45 km); D.N. Nagar Police Station (police, 1.79 km); Versova Police Station (police, 1.79 km); Heath Guard Chemist and Supermarket (pharmacy, 1.82 km)
  traffic: Traffic report unverified (no traffic source configured on this server).
Hindi toggle: html lang=hi
looping animations after pause: 0
console errors before going offline: 0
offline card: true lastPlan=true
console errors total: 0
```

Two lines above read `false` only because the script looked before the lazy QR code and the clipboard write had finished. Both were re-checked on the live site, with `/api/bridge` answered locally so no Gemini call was made:

```
QR image shown: true
SOS copied: true, clipboard matches: true
console errors: 0
```

Notes:

- **Gemini:** all eleven submissions were read by `gemini-3.5-flash-lite`. In an earlier run on 8 December the free-tier quota ran out partway and four examples fell back to keyword rules, saying so on screen; heavy back-to-back use can still do that.
- **Voice note:** this time Gemini returned no transcript (`heard: ""`). The emergency rules still fired, on the symptoms it extracted, but there was no heard text to highlight.
- **Nearby help:** real places at Mumbai (19.076, 72.8777 and 19.1197, 72.8468) and Delhi. Only hospitals, pharmacies and police came back, which matches the Nominatim layer (Overpass would also list clinics and fire stations); the response does not name its source, so that is an inference.
- **Traffic:** this run was made before a TomTom key was added, so reports said unverified. A second run is recorded below.
- **Fact Check:** the key works; the viral-forward claim has no published review, so it is shown as unverified with that reason.

### After adding the TomTom key and Upstash Redis (9 December 2026)

`/api/health` then reported `isTrafficConfigured: true`. One more live "Traffic jam" run in Chrome, at Mumbai (19.1197, 72.8468), with the console watched:

```
http=200 status=act aiMode=gemini events=traffic+accident
traffic evidence: status=warning | TomTom lists 149 current incident(s) within about 5 km, for example: road closed (Guru Nanak Marg → 28th Road).
route link shown: true
console errors: 0
```

TomTom's free key does cover the Traffic Incidents API. In a large city the count is always high, so the report names the single worst incident instead of listing them all. The Upstash variables are set on the demo. The owner confirmed in Upstash's Data Browser that `rate:…` keys are being written, so the shared limiter is live there. (A first attempt had the URL pasted with its quotes, which the app rejected and logged as `env_value_ignored`; correcting it fixed that.)

## Efficiency measurement

Gzip of every `<script src>` on `/` from `next start`, measured locally after each change:

| Build                                                     | Scripts | Gzipped                      |
| --------------------------------------------------------- | ------- | ---------------------------- |
| Before lazy loading                                       | 8       | 189.0 KB (app chunk 16.7 KB) |
| After lazy plan cards, Hindi dictionary and example texts | 8       | 181.9 KB (app chunk 9.7 KB)  |
| With the pause button and error boundary (9 December)     | 8       | 182.4 KB (app chunk 10.1 KB) |
| With each plan keeping its own location and language      | 8       | 182.6 KB (app chunk 10.4 KB) |
| With traffic reports and the eighth example               | 8       | 182.7 KB (app chunk 10.5 KB) |

## What is not covered

| Gap                                                 | Why                                                | How to check                                         |
| --------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------- |
| Gemini on every CI run                              | CI must not call Gemini or spend a key             | `npm run smoke:live` (output above)                  |
| Real Web Speech recognition and voices              | needs a microphone and OS voices                   | manual check in [ACCESSIBILITY.md](ACCESSIBILITY.md) |
| Screen readers and real phones                      | not automatable here                               | checklist in [ACCESSIBILITY.md](ACCESSIBILITY.md)    |
| `layout.tsx`, `page.tsx`, `manifest.ts`, `proxy.ts` | framework entry files; excluded from unit coverage | covered by E2E and `smoke:prod`                      |
