# LifeLine Bridge

[![CI](https://github.com/chourasiavinit9-dev/lifeline-bridge/actions/workflows/ci.yml/badge.svg)](https://github.com/chourasiavinit9-dev/lifeline-bridge/actions/workflows/ci.yml)

**Problem:** in an emergency, the information people have is messy (a typed panic message, a voice note in Hindi, a photo of a prescription, a viral forward), and nobody has time to turn it into safe, correct action. **Solution:** LifeLine Bridge takes that messy input, has Gemini turn it into structured facts in one multimodal call, verifies those facts against deterministic rules and public data, and returns ranked life-saving actions, nearby help, first aid and a ready-to-send SOS, and it still works when Gemini is down.

> Problem statement (Hack2Skill Prompt Wars): "Build a Gemini-powered App that solves for societal benefit by acting as a universal bridge between human intent and complex systems. Participants must create a functional interface that takes unstructured, messy, real-world inputs that can be anything (voice, traffic, weather, news, photos or a messy stack of medical history) and instantly converts them into structured, verified, and life-saving actions."

**Live demo:** https://lifeline-bridge.vercel.app · **No login needed.** If anyone is in danger, call **112**.

| Phone                                                              | Desktop                                                             |
| ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| ![Emergency plan on a phone](docs/screenshots/phone-emergency.png) | ![Verified flood plan on desktop](docs/screenshots/desktop-act.png) |

## Chosen vertical

**Emergency response: health and civic safety.** One assistant for the two places messy information turns dangerous: a person's own health (medicine lists, symptoms, conditions) and their surroundings (road accidents, traffic, flooding, fire, extreme heat, earthquakes, rumours).

## Approach and logic

Decisions come from typed signals, never from free text or AI wording. The pipeline runs in this fixed order:

1. **Emergency rules first.** Nine curated rules (English, Hindi, Hinglish) run on the raw text before any AI call, and again on what Gemini read from a photo, heard in a voice note, or extracted as symptoms. The second pass can only add emergencies. AI output can never remove or downgrade one.
2. **One Gemini call** reads text, photo and voice together and returns Zod-validated facts plus its confidence and an injection flag. A busy model (5xx) is retried once; a missing or out-of-quota model (404/429) is skipped; the next model is tried; after a 25 s budget the plan falls back to curated keyword rules. Results are cached by content hash.
3. **Verification by domain adapter.** Health facts are checked against a curated drug-interaction table with Indian brand aliases. Civic facts are checked against Open-Meteo (IMD rain and heat thresholds, CPCB AQI), the USGS earthquake feed and Google Fact Check Tools; traffic reports against TomTom Traffic Incidents when a key is set. Every check produces an evidence item that names its source. Anything that couldn't be checked is flagged, never assumed.
4. **Plan builder.** It ranks actions by urgency, links each action to its evidence and decides the status:

| Signal (checked in this order)                                            | Status      | What the person sees                                           |
| ------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| Any emergency rule fired (text, photo or voice)                           | `emergency` | Red card, "Call 108/112" pill, numbered first aid with sources |
| Gemini unavailable (no key, all models busy, or an error)                 | `degraded`  | Ink card, orange "needs review" chip, rules-only plan          |
| Prompt injection suspected, Gemini confidence < 0.6, or nothing extracted | `review`    | Ink card, orange "needs review" chip                           |
| Otherwise                                                                 | `act`       | Lime card, verified ranked actions                             |

Context also changes what runs: a shared location adds weather, air-quality and earthquake checks plus nearby help (OpenStreetMap places from Overpass, then Nominatim if every mirror is down, or real map-search links and 112/108 when neither answers). A jam or blocked road adds a traffic check, route advice, "let emergency vehicles pass" and a Google Maps directions link. A rumour adds fact-checks. Medicines add interaction and duplicate-ingredient checks. Emergencies add first aid. Health plans get a FHIR bundle and a signed clinician QR. Civic plans get CAP 1.2 and Open311 drafts.

## How it works

```
  text · voice · photo · location
               │
     ┌─────────▼──────────┐   POST /api/bridge (secureRoute: rate limit, size cap, Zod)
     │ sanitise + injection│
     └─────────┬──────────┘
               ▼
     ┌────────────────────┐    can only ADD emergencies
     │ 1. emergency rules  │◄────────────────────────────┐
     └─────────┬──────────┘                              │
               ▼                                         │
     ┌────────────────────┐  busy → retry; 429 → next model; else rules
     │ 2. Gemini (1 call)  │── text read from photo / heard in audio ─┘
     │    cached by hash   │
     └─────────┬──────────┘
               ▼
     ┌────────────────────┐  health: drug table   civic: Open-Meteo · USGS · Fact Check · TomTom
     │ 3. domain adapters  │  every source → evidence item (or flagged unverified)
     └─────────┬──────────┘
               ▼
     ┌────────────────────┐  status · ranked actions · first aid · ledger
     │ 4. plan builder     │  + FHIR / CAP / Open311 drafts + signed QR packet
     └─────────┬──────────┘
               ▼
   UI: status card · actions · nearby help (Overpass → Nominatim, lazy map) · SOS share
       · messy-to-structured highlights · "Why should I trust this?" timeline
       · Listen (speech) · offline emergency card (PWA)
```

## Problem statement → feature → proof

| Phrase                     | Feature                                                                                                                                                                                                                                                           | File                                                                                                                      | Test                                                                                                                                                                |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| unstructured, messy inputs | free text in any language mix, 8 example pills                                                                                                                                                                                                                    | [InputWorkbench.tsx](src/components/workbench/InputWorkbench.tsx)                                                         | [ruleBasedExtractor.test.ts](tests/unit/domain/ruleBasedExtractor.test.ts), [examplesAndFailures.spec.ts](tests/e2e/examplesAndFailures.spec.ts)                    |
| voice                      | dictation (en-IN, hi-IN) and voice-note upload transcribed by Gemini                                                                                                                                                                                              | [useDictation.ts](src/hooks/useDictation.ts), [bridgeService.ts](src/lib/server/bridge/bridgeService.ts)                  | [workbench.test.tsx](tests/ui/workbench.test.tsx), live: real WAV → emergency (TESTING.md), [uiFlows.spec.ts](tests/e2e/uiFlows.spec.ts) "voice note upload"        |
| traffic                    | jams and blocked roads recognised (English and Hindi), checked against live TomTom incidents (key set on the demo; without a key or a location the report is shown as unverified), route and emergency-vehicle advice, Google Maps directions link, Open311 draft | [trafficEvidence.ts](src/lib/domain/civic/trafficEvidence.ts), [tomtomClient.ts](src/lib/server/external/tomtomClient.ts) | [trafficReports.test.ts](tests/unit/server/trafficReports.test.ts), [trafficAndNearbyFallback.spec.ts](tests/e2e/trafficAndNearbyFallback.spec.ts)                  |
| weather                    | Open-Meteo rain and heat vs IMD thresholds, CPCB AQI                                                                                                                                                                                                              | [hazardThresholds.ts](src/lib/domain/civic/hazardThresholds.ts)                                                           | [hazardThresholds.test.ts](tests/unit/domain/hazardThresholds.test.ts), [bridgeApi.spec.ts](tests/e2e/bridgeApi.spec.ts) "flood report"                             |
| news                       | claims checked with Google Fact Check Tools; unreviewed or unchecked claims say why                                                                                                                                                                               | [factCheckEvidence.ts](src/lib/domain/civic/factCheckEvidence.ts)                                                         | [civicAndFactCheck.test.ts](tests/unit/domain/civicAndFactCheck.test.ts), [examplesAndFailures.spec.ts](tests/e2e/examplesAndFailures.spec.ts) "viral forward"      |
| photos                     | photo upload read by Gemini (prescription example)                                                                                                                                                                                                                | [mediaValidation.ts](src/lib/server/media/mediaValidation.ts)                                                             | [uiFlows.spec.ts](tests/e2e/uiFlows.spec.ts) "photo upload", [geminiSafetyAndMedia.test.ts](tests/unit/server/geminiSafetyAndMedia.test.ts)                         |
| medical history            | medicines with Indian brands, interaction and duplicate checks                                                                                                                                                                                                    | [medicineVerification.ts](src/lib/domain/health/medicineVerification.ts)                                                  | [medicineVerification.test.ts](tests/unit/domain/medicineVerification.test.ts), [examplesAndFailures.spec.ts](tests/e2e/examplesAndFailures.spec.ts) "clinician QR" |
| structured                 | Zod-validated plan; "Messy to structured" highlights                                                                                                                                                                                                              | [planSchemas.ts](src/lib/schemas/planSchemas.ts), [factHighlights.ts](src/lib/domain/trust/factHighlights.ts)             | [trustViews.test.ts](tests/unit/domain/trustViews.test.ts), [uiFlows.spec.ts](tests/e2e/uiFlows.spec.ts) "highlights"                                               |
| verified                   | evidence per source and the "Why should I trust this?" timeline                                                                                                                                                                                                   | [verificationTimeline.ts](src/lib/domain/trust/verificationTimeline.ts)                                                   | [uiFlows.spec.ts](tests/e2e/uiFlows.spec.ts) "timeline", [trustViews.test.ts](tests/unit/domain/trustViews.test.ts)                                                 |
| life-saving actions        | emergency rules, ranked actions, cited first aid, nearby help, SOS share                                                                                                                                                                                          | [planBuilder.ts](src/lib/domain/plan/planBuilder.ts)                                                                      | [planBuilder.test.ts](tests/unit/domain/planBuilder.test.ts), [uiFlows.spec.ts](tests/e2e/uiFlows.spec.ts) "emergency"                                              |

The full matrix (requirement → feature → UI control → file → test) is in [PROBLEM_ALIGNMENT.md](PROBLEM_ALIGNMENT.md).

## How each criterion is met

| Criterion         | Evidence                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| Problem alignment | [PROBLEM_ALIGNMENT.md](PROBLEM_ALIGNMENT.md): each requirement mapped to a feature, file and test              |
| Code quality      | [CODE_QUALITY.md](CODE_QUALITY.md): size limits, ESLint rules, knip and strict TypeScript                      |
| Security          | [SECURITY.md](SECURITY.md): threat model, nonce CSP, validation, rate limits, nothing stored on the server     |
| Efficiency        | [EFFICIENCY.md](EFFICIENCY.md): one AI call, caches, 183.5 KB gzipped first-load JavaScript, lazy map          |
| Testing           | [TESTING.md](TESTING.md) and [test-results.txt](test-results.txt): 395 unit and component tests, 111 E2E tests |
| Accessibility     | [ACCESSIBILITY.md](ACCESSIBILITY.md): WCAG 2.2 AA mapping, axe checks, screen readers and real phones          |
| Gemini use        | [AI.md](AI.md): prompt, schema, injection controls, fallback                                                   |

## Assumptions

- Users are in India: emergency numbers are 112, 108 (ambulance), 100 (police), 101 (fire) and Tele-MANAS 14416. Thresholds follow IMD and CPCB.
- Gemini helps reading but is never trusted to decide safety. Rules and sources decide, and AI facts are merged with rule matches, not swapped for them.
- The curated drug table is deliberately small and cited. Unknown medicines are flagged "ask a pharmacist", never guessed.
- Location is optional and used only for the request. Nothing is stored on the server; the last plan stays only in the browser (for the offline card).
- A plan belongs to the moment it was made: it keeps that location and language. To plan for a new place or language, press "Bridge it" again.
- Traffic is checked only as far as a source allows: without a TomTom key, a location or an answer, the report is shown as unverified with that reason. An empty incident list never "disproves" it.
- Google Maps links cannot be told to avoid a place, so the route link opens directions for the person to choose from; the app does not claim to reroute them.
- Nominatim is used only as a person-triggered fallback, within [its usage policy](https://operations.osmfoundation.org/policies/nominatim/): identified, cached 24 h, at most 1 request a second per server instance, and `NOMINATIM_DISABLED` switches it off.
- Nothing is sent on the person's behalf: SOS links only open WhatsApp or SMS with text filled in, and handoffs are drafts.
- Rate limits are shared across instances only when Upstash Redis is configured (it is configured on the live demo); otherwise they, like the Gemini and nearby caches, are per server instance ([SECURITY.md](SECURITY.md)).

## Google services used

| Service                                                                                        | Where                                                                                    |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Gemini API (`@google/genai`, structured JSON output, inline image and audio)                   | [src/lib/server/gemini/geminiClient.ts](src/lib/server/gemini/geminiClient.ts)           |
| Google Fact Check Tools API (key set on production; optional)                                  | [src/lib/server/external/factCheckClient.ts](src/lib/server/external/factCheckClient.ts) |
| Google Maps URLs (no key: driving directions for traffic, map search when nearby lookup fails) | [src/lib/domain/nearby/mapSearchLinks.ts](src/lib/domain/nearby/mapSearchLinks.ts)       |

## Code map

| Folder                                    | Responsibility                                                                                                   | Entry file                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `src/app/api`                             | Four routes, all wrapped by `secureRoute`                                                                        | [bridge/route.ts](src/app/api/bridge/route.ts)                         |
| `src/lib/server`                          | Route wrapper, validated environment, rate limiters (memory + optional Upstash Redis), logger, LRU cache, pacing | [secureRoute.ts](src/lib/server/secureRoute.ts)                        |
| `src/lib/server/bridge`                   | Orchestrates one request top to bottom                                                                           | [bridgeService.ts](src/lib/server/bridge/bridgeService.ts)             |
| `src/lib/server/gemini`                   | Prompt safety, single Gemini call, model fallback, cache                                                         | [aiExtractionService.ts](src/lib/server/gemini/aiExtractionService.ts) |
| `src/lib/server/external`                 | One fetch helper plus a client per outbound service                                                              | [fetchValidatedJson.ts](src/lib/server/external/fetchValidatedJson.ts) |
| `src/lib/server/verification`             | Health and civic domain adapters                                                                                 | [domainAdapters.ts](src/lib/server/verification/domainAdapters.ts)     |
| `src/lib/domain`                          | Pure logic: rules, thresholds, plan, SOS, handoffs, highlights, timeline                                         | [plan/planBuilder.ts](src/lib/domain/plan/planBuilder.ts)              |
| `src/lib/schemas` · `types` · `constants` | One place each for Zod schemas, shared types and constants (limits, emergency numbers, urgency)                  | [planSchemas.ts](src/lib/schemas/planSchemas.ts)                       |
| `src/lib/security`                        | Nonce-based Content-Security-Policy builder used by the proxy                                                    | [contentSecurityPolicy.ts](src/lib/security/contentSecurityPolicy.ts)  |
| `src/hooks`                               | All UI state and API calls                                                                                       | [useWorkbench.ts](src/hooks/useWorkbench.ts)                           |
| `src/components`                          | Presentational components, one per file; plan cards load lazily                                                  | [LifeLineApp.tsx](src/components/LifeLineApp.tsx)                      |
| `src/styles`                              | Token-based CSS (tokens, base, layout, components, pills, forms, results, nearby, motion, responsive)            | [tokens.css](src/styles/tokens.css)                                    |
| `tests`                                   | Unit (node), UI (jsdom + axe), E2E (Playwright + axe, fake external APIs)                                        | [tests/e2e/uiFlows.spec.ts](tests/e2e/uiFlows.spec.ts)                 |

## Setup

```bash
npm ci
cp .env.example .env.local   # add GEMINI_API_KEY (optional: FACT_CHECK_API_KEY, TOMTOM_API_KEY, PACKET_SIGNING_SECRET, UPSTASH_REDIS_REST_URL/TOKEN)
npm run dev                  # http://localhost:3000
```

Without `GEMINI_API_KEY` the app still runs in degraded, rules-only mode.

## Test commands

```bash
npm run lint            # ESLint, zero warnings (size and complexity limits enforced)
npm run typecheck       # strict TypeScript
npm run test:coverage   # 395 unit and component tests, 100% coverage enforced
npm run build && PW_CHANNEL=chrome npm run test:e2e   # 111 Playwright tests, external APIs faked
npm run smoke:prod      # boots the build and checks home, health, bridge, nearby and packet
npm run knip            # unused files, exports, dependencies
npm run smoke:live [url]  # real Gemini against a running server (local with your key, or production)
```

CI runs format, lint, typecheck, knip, coverage, `npm audit --audit-level=high`, build, the production smoke test and E2E on every push ([ci.yml](.github/workflows/ci.yml)).

## Documentation

[ARCHITECTURE.md](ARCHITECTURE.md) · [CODE_QUALITY.md](CODE_QUALITY.md) · [EFFICIENCY.md](EFFICIENCY.md) · [AI.md](AI.md) · [SECURITY.md](SECURITY.md) · [TESTING.md](TESTING.md) · [ACCESSIBILITY.md](ACCESSIBILITY.md) · [API_DOCS.md](API_DOCS.md) · [PROBLEM_ALIGNMENT.md](PROBLEM_ALIGNMENT.md) · [UI_CONTRACT.md](UI_CONTRACT.md) · [test-results.txt](test-results.txt)

General guidance only, not medical advice. If anyone is in danger, call 112.
