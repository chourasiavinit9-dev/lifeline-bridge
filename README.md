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

## Core algorithm and workflow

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

## Technology stack

| Layer       | Technology (version)                                                                              | Used for                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Framework   | Next.js 16.5 (App Router), React 19.3                                                             | pages, API routes, per-request rendering for the nonce CSP                       |
| Language    | TypeScript 6.0, `strict` plus `noUncheckedIndexedAccess`                                          | all source and tests                                                             |
| AI          | Gemini API through `@google/genai` 3.8                                                            | one multimodal call per request: text, photo and voice to structured facts       |
| Validation  | Zod 4.6                                                                                           | every request, every AI and outside-service response, every environment variable |
| Maps        | Leaflet 1.9 with OpenStreetMap tiles (loaded lazily)                                              | nearby-help map; the same places are listed as text                              |
| QR          | `qrcode` 1.5, drawn as SVG paths                                                                  | signed clinician packet                                                          |
| Live data   | Open-Meteo, USGS, Google Fact Check Tools, TomTom Traffic, Overpass and Nominatim (OpenStreetMap) | verifying facts and finding nearby help                                          |
| Rate limits | Upstash Redis REST (optional; in-memory fallback)                                                 | limits shared across serverless instances                                        |
| Hosting     | Vercel (Hobby)                                                                                    | https://lifeline-bridge.vercel.app                                               |
| Quality     | ESLint 9 (typescript-eslint, SonarJS), Prettier, knip                                             | zero warnings, size and complexity limits, no unused code                        |
| Tests       | Vitest 5 (node and jsdom), Testing Library, vitest-axe, Playwright 1.65, axe-core                 | unit, component, accessibility and end-to-end tests                              |
| CI          | GitHub Actions                                                                                    | every push: format, lint, types, knip, coverage, audit, build, smoke, E2E        |

## How the solution works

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

## End-to-end user journey

1. **Open the site.** No login. The EN / हिन्दी toggle and eight example pills are ready, and on phones and tablets a "Call 112" button stays fixed at the bottom.
2. **Describe the situation in any mix of ways:** type, dictate, attach a photo (for example a prescription), upload a voice note, or press "Use my location". If the browser blocks the microphone or location, the page says why and what to try.
3. **Press "Bridge it".** The button reads "Bridging…" and "Reading and verifying…" is announced; focus stays put.
4. **Emergency rules run first** on the raw words, then **Gemini reads everything in one call**, then **each fact is checked** against drug tables, weather and air quality, earthquakes, fact-checks or live traffic.
5. **The plan appears** and focus moves to its headline: a status in words and colour (Emergency, Verified, Caution or needs review), numbered actions, cited first aid when there is an emergency, and nearby hospitals, pharmacies and police on a map and in a list.
6. **Check why to trust it.** "Messy to structured" highlights show where each fact came from; "Why should I trust this?" lists every check with pass or warning and its source.
7. **Act.** Call 112 or 108, open directions, send the ready SOS by WhatsApp or SMS (nothing is sent automatically), press Listen to hear the plan, or hand a clinician the signed QR, FHIR, CAP or Open311 draft.
8. **Later, offline.** The emergency numbers and the last plan stay available on the device.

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

## Assumptions made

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

## Security and defence architecture

Defence in depth, from the browser edge to the outside services. Details and the threat model: [SECURITY.md](SECURITY.md).

| Layer             | Controls                                                                                                                                                                                                                                                   | Where                                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser edge      | Nonce-based CSP with `strict-dynamic` on every page and a fixed CSP on static files; HSTS; `X-Frame-Options: DENY`; `nosniff`; strict Referrer-Policy; Permissions-Policy (camera off, microphone and location only for this site); `X-Powered-By` removed | [src/proxy.ts](src/proxy.ts), [next.config.ts](next.config.ts)                                                                               |
| Every API request | One wrapper for all four routes: per-client rate limit (shared through Upstash), streamed body cap (3.6 MB bridge, 16 KB others), Zod validation, request id, `no-store`, stable error codes, never an error message or stack                              | [secureRoute.ts](src/lib/server/secureRoute.ts)                                                                                              |
| Input and AI      | Prompt text sanitised and checked for injection (a suspected injection gives a `review` plan); media type decided by magic bytes; Gemini output validated by Zod; AI can add facts but never remove or downgrade an emergency                              | [src/lib/server/gemini](src/lib/server/gemini), [mediaValidation.ts](src/lib/server/media/mediaValidation.ts)                                |
| Outbound calls    | Fixed list of hosts, timeouts, Zod on every response, failures returned as values; the test-only redirect is accepted only for this machine                                                                                                                | [externalEndpoints.ts](src/lib/server/external/externalEndpoints.ts), [fetchValidatedJson.ts](src/lib/server/external/fetchValidatedJson.ts) |
| Secrets and data  | Keys only in server-only modules and Vercel (sensitive); environment validated by Zod; nothing stored on the server; logs carry event names, never bodies; clinician packet signed with HMAC; SOS never sent automatically                                 | [serverEnv.ts](src/lib/server/serverEnv.ts), [clinicianPacket.ts](src/lib/server/handoff/clinicianPacket.ts)                                 |
| Supply chain      | `npm audit --audit-level=high` in CI (0 vulnerabilities), knip for unused dependencies, `.env*` ignored by git                                                                                                                                             | [ci.yml](.github/workflows/ci.yml), [.gitignore](.gitignore)                                                                                 |

## Accessibility

### Accessibility standard

**WCAG 2.2 level AA.** No AAA claim. The criterion-by-criterion mapping is in [ACCESSIBILITY.md](ACCESSIBILITY.md).

### Compliance baseline and core principles

- **Perceivable, operable, understandable, robust:** status is never colour alone, everything works by keyboard, errors say what to do, and only native HTML controls are used.
- **Checked automatically:** axe in real Chrome at 320, 390, 820, 1280 and 1920 px and in landscape, for home, emergency, act, review and degraded plans; axe in jsdom for components; 44 px targets; reflow at 320 px and at 200% and 400% zoom; reduced motion; forced colours.
- **Checked by hand:** VoiceOver, TalkBack and NVDA, and real phones, by the project owner (9 December 2026).
- **A pause control** stops every animation and transition.

### Semantic HTML and landmark structure

A skip link is the first focusable element. The page has `banner`, a `navigation` named "Sections", `main` and `contentinfo`; one `h1`; an `h2` for every card; sections named by their headings; ordered lists for steps; and only native buttons, links and inputs, with no clickable `div`s.

### Twin representation rule for data visualisation

Every visual carries a text twin, so nothing is available only as a picture or a colour:

| Visual                          | Text twin                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| Nearby-help map markers         | the same places as a list with name, distance and Directions and Call links                       |
| Status colour (red, lime, ink)  | an icon and a word: Emergency, Verified, Caution, needs review                                    |
| Timeline nodes                  | "pass" or "warning" plus the check and its source                                                 |
| Highlights in the original text | buttons named "fact, kind" (for example "Ecosprin 75 medicine") with an announced detail          |
| Clinician QR code               | a labelled image; the medicines, conditions and symptoms it carries are shown as text in the plan |

### Keyboard navigation and visible focus indicator

DOM order matches visual order (checked at four widths). A 3 px focus ring changes colour per surface so it stays visible on lime, violet, white and red. Focus moves to the plan headline when a plan arrives, returns to the file picker when an attachment is removed, and is never hidden behind the phone's fixed call bar. Busy buttons use `aria-disabled`, so they keep focus and ignore repeat presses.

### ARIA live regions and dynamic announcements

Loading and the plan headline are in a `role="status"` region (`aria-live="polite"`, `aria-atomic="true"`). Copy feedback, nearby results, "Listening…" and location problems are polite announcements. Request errors, attachment errors and dictation failures use `role="alert"`. Each is checked in [screenReaderTree.spec.ts](tests/e2e/screenReaderTree.spec.ts).

### Form accessibility and explicit label associations

The text box has a `<label for>` and its hint is linked with `aria-describedby`. The photo and voice-note pickers are labelled file inputs, and their visible copy is hidden from screen readers so it is not read twice. Toggles use `aria-pressed`. Every error names the problem and the next step, with the 112 safety line.

### Contrast ratios and multilingual (RTL) support

| Text on background                | Ratio  |
| --------------------------------- | ------ |
| Ink on white                      | 18.5:1 |
| Ink on lime / lime on ink         | 15.6:1 |
| Ink on ash                        | 15.6:1 |
| White on red (emergency)          | 6.5:1  |
| White on violet / violet on white | 5.7:1  |
| Ink on orange (needs review chip) | 5.7:1  |
| Lime on violet                    | 4.9:1  |

Every pair meets the 4.5:1 AA minimum for normal text; axe confirms it in Chrome, and in forced-colours mode the computed text contrast is checked as well.

The interface, plans, Listen voice and dictation work in **English and Hindi**. `<html lang>` follows the toggle and each plan keeps its own `lang`, so screen readers switch voice. **Right-to-left languages are not supported yet.** Both shipped languages are left-to-right, and the layout still uses some physical left/right CSS properties. Adding Urdu or Arabic would mean converting those and setting `dir="rtl"`.

## Automated test results scoreboard

From the latest run on 9 December 2026 (`npm run test:coverage` and `npm run test:e2e` with Chrome; the clean-clone log is [test-results.txt](test-results.txt)). CI repeats both on every push.

**Unit and component tests** (Vitest 5.1)

| Test suite                                        | Purpose                                                                                                                                                                                                                           | Tests   | Status                  |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------- |
| [tests/unit/domain](tests/unit/domain) (12 files) | Emergency rules, keyword extraction, drug interactions, IMD and CPCB thresholds, hazard evidence, plan builder, first aid, handoffs, SOS, trust views                                                                             | 110     | ✅ 110 / 110 passed     |
| [tests/unit/server](tests/unit/server) (17 files) | Gemini client, model fallback and cache, prompt safety and media checks, every outside-service client (Open-Meteo, USGS, Fact Check, TomTom, Overpass, Nominatim), verification, rate limits, request body caps, CSP, environment | 170     | ✅ 170 / 170 passed     |
| [tests/unit/api](tests/unit/api) (2 files)        | Bridge and health routes end to end through the route wrapper                                                                                                                                                                     | 10      | ✅ 10 / 10 passed       |
| [tests/ui](tests/ui) (16 files)                   | Components and hooks with axe: workbench, dictation, location, examples, results, map and cards, share and Listen, offline card, language, error boundary                                                                         | 105     | ✅ 105 / 105 passed     |
| **Total**                                         | **47 files; coverage 100% of statements (1928), branches (765), functions (543) and lines (1717), enforced**                                                                                                                      | **395** | **✅ 395 / 395 passed** |

**Browser tests** (Playwright 1.65, Chrome, every outside service faked)

| Test suite                                                                                                                                                                                                 | Purpose                                                                                                                                                                      | Tests   | Status                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------- |
| [accessibility.spec.ts](tests/e2e/accessibility.spec.ts)                                                                                                                                                   | axe at 320, 390, 820, 1280 and 1920 px and landscape, for home and every plan state                                                                                          | 30      | ✅ 30 / 30 passed       |
| [examplesAndFailures.spec.ts](tests/e2e/examplesAndFailures.spec.ts)                                                                                                                                       | All 8 example pills, fact-check, earthquake, cache, clinician QR, SOS copy, oversized and rate-limited requests, a failing chunk                                             | 16      | ✅ 16 / 16 passed       |
| [uiFlows.spec.ts](tests/e2e/uiFlows.spec.ts)                                                                                                                                                               | Happy path, AI down, 503 fallback, emergency, photo, voice note, nearby help and its fallback, Hindi, highlights, timeline, Listen, keyboard only, offline card              | 15      | ✅ 15 / 15 passed       |
| [a11yBehaviour.spec.ts](tests/e2e/a11yBehaviour.spec.ts)                                                                                                                                                   | Focus and announcements, 44 px targets, 200% and 400% zoom, reduced motion                                                                                                   | 12      | ✅ 12 / 12 passed       |
| [screenReaderTree.spec.ts](tests/e2e/screenReaderTree.spec.ts)                                                                                                                                             | The 13-row screen-reader checklist, read from the accessibility tree                                                                                                         | 6       | ✅ 6 / 6 passed         |
| [geminiApi.spec.ts](tests/e2e/geminiApi.spec.ts)                                                                                                                                                           | Happy path, 503 fallback to the backup model, AI down to rules, medicines read from a photo, an emergency heard in a voice note                                              | 5       | ✅ 5 / 5 passed         |
| [headerFocusOrder.spec.ts](tests/e2e/headerFocusOrder.spec.ts)                                                                                                                                             | Header focus order matches the layout at four widths                                                                                                                         | 4       | ✅ 4 / 4 passed         |
| [bridgeApi.spec.ts](tests/e2e/bridgeApi.spec.ts), [lifeSavingApi.spec.ts](tests/e2e/lifeSavingApi.spec.ts)                                                                                                 | Chest pain is always an emergency, a flood report checked against IMD, a generic 400 for invalid input, nearby places, first aid and health handoffs, CAP and Open311 drafts | 6       | ✅ 6 / 6 passed         |
| [securityHeaders.spec.ts](tests/e2e/securityHeaders.spec.ts)                                                                                                                                               | Nonce CSP on pages, fixed CSP on static files, hardening headers, `no-store`                                                                                                 | 3       | ✅ 3 / 3 passed         |
| [focusKept.spec.ts](tests/e2e/focusKept.spec.ts), [focusNotObscured.spec.ts](tests/e2e/focusNotObscured.spec.ts)                                                                                           | Focus stays on Bridge it when a request fails, a second press sends nothing, focus never hides behind the phone call bar                                                     | 5       | ✅ 5 / 5 passed         |
| [forcedColors.spec.ts](tests/e2e/forcedColors.spec.ts), [motionToggle.spec.ts](tests/e2e/motionToggle.spec.ts)                                                                                             | High Contrast in light and dark; the pause-animations toggle stops every loop and is a 44 px target                                                                          | 4       | ✅ 4 / 4 passed         |
| [permissionFailures.spec.ts](tests/e2e/permissionFailures.spec.ts), [trafficAndNearbyFallback.spec.ts](tests/e2e/trafficAndNearbyFallback.spec.ts), [planLocation.spec.ts](tests/e2e/planLocation.spec.ts) | Blocked location and microphone; TomTom traffic and the Nominatim fallback; a plan keeping its location                                                                      | 5       | ✅ 5 / 5 passed         |
| **Total**                                                                                                                                                                                                  | **17 spec files**                                                                                                                                                            | **111** | **✅ 111 / 111 passed** |

**Static checks and build**

| Check                                                   | Result               |
| ------------------------------------------------------- | -------------------- |
| Prettier, ESLint (`--max-warnings 0`), TypeScript, knip | ✅ 0 issues          |
| `npm audit --audit-level=high`                          | ✅ 0 vulnerabilities |
| Production smoke test (`npm run smoke:prod`)            | ✅ 6 / 6 passed      |
| First-load JavaScript                                   | 183.5 KB gzipped     |

## Final evaluation scorecard

Each category with the standard it targets, what was measured, and where to check it. These are measurements you can re-run, not self-assigned scores.

| Category                 | Target standard                                                                             | Measured result                                                                                                                          | Primary evidence                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **1. Code quality**      | Strict TypeScript, zero lint warnings, functions ≤ 25 lines, complexity ≤ 10, no dead code  | 0 errors, 0 warnings; 138 source files, median 47 lines, longest 193; knip finds nothing unused                                          | [CODE_QUALITY.md](CODE_QUALITY.md), [tsconfig.json](tsconfig.json), [eslint.config.mjs](eslint.config.mjs) |
| **2. Security**          | OWASP Top 10 basics: validate every input, nonce CSP, rate limits, no error or secret leaks | CSP live on every response; Zod on all 4 routes and every AI and outside-service reply; 0 audit findings; 0 secrets in git history       | [SECURITY.md](SECURITY.md), [secureRoute.ts](src/lib/server/secureRoute.ts), [proxy.ts](src/proxy.ts)      |
| **3. Efficiency**        | One AI call per action, cached by content hash, lazy loading, small first load              | 1 Gemini call per request; SHA-256 content-hash LRU cache (30 min); 183.5 KB gzipped first load; map and plan cards load lazily          | [EFFICIENCY.md](EFFICIENCY.md), [aiExtractionService.ts](src/lib/server/gemini/aiExtractionService.ts)     |
| **4. Testing**           | Every behaviour tested, 100% coverage, browser tests in CI                                  | 395 of 395 unit and component tests, 100% statements, branches, functions and lines (enforced); 111 of 111 browser tests; CI green       | [TESTING.md](TESTING.md), [test-results.txt](test-results.txt), [ci.yml](.github/workflows/ci.yml)         |
| **5. Accessibility**     | WCAG 2.2 Level AA                                                                           | axe: 0 violations at 6 viewports and 5 states; 13 of 13 screen-reader-tree checks; VoiceOver, TalkBack and NVDA run by hand by the owner | [ACCESSIBILITY.md](ACCESSIBILITY.md), [screenReaderTree.spec.ts](tests/e2e/screenReaderTree.spec.ts)       |
| **6. Problem alignment** | Every phrase of the problem statement traced to a feature, file and test                    | 18 of 18 requirements mapped, each with a unit test and a browser test; 8 of 8 examples work on the live site                            | [PROBLEM_ALIGNMENT.md](PROBLEM_ALIGNMENT.md), [docs/live-checks.md](docs/live-checks.md)                   |
| **Gemini use**           | Structured output, validated, safe when it fails                                            | one multimodal call; Zod-checked output; injection flagged for review; model fallback, then rules                                        | [AI.md](AI.md)                                                                                             |
| **Overall**              | All of the above, on every push                                                             | CI green; live demo healthy (`/api/health`: AI, fact check and traffic configured)                                                       | [ci.yml](.github/workflows/ci.yml), https://lifeline-bridge.vercel.app/api/health                          |

## Google services used

| Service                                                                                        | Where                                                                                    |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Gemini API (`@google/genai`, structured JSON output, inline image and audio)                   | [src/lib/server/gemini/geminiClient.ts](src/lib/server/gemini/geminiClient.ts)           |
| Google Fact Check Tools API (key set on production; optional)                                  | [src/lib/server/external/factCheckClient.ts](src/lib/server/external/factCheckClient.ts) |
| Google Maps URLs (no key: driving directions for traffic, map search when nearby lookup fails) | [src/lib/domain/nearby/mapSearchLinks.ts](src/lib/domain/nearby/mapSearchLinks.ts)       |

## Project directory structure

```
lifeline-bridge/
├── src/
│   ├── app/              pages, layout, manifest and the four API routes (bridge, nearby, packet/verify, health)
│   ├── components/       one component per file: layout, workbench, results, offline card
│   ├── hooks/            all UI state and API calls (workbench, bridge, dictation, location, nearby, speech)
│   ├── lib/
│   │   ├── server/       route wrapper, environment, rate limits, Gemini, outside-service clients, verification
│   │   ├── domain/       pure logic: emergency rules, thresholds, plan builder, SOS, handoffs, trust views
│   │   ├── schemas/      Zod schemas for requests, plans, AI output and outside services
│   │   ├── constants/    limits, emergency numbers, examples, vocabulary
│   │   ├── i18n/         English and Hindi dictionaries
│   │   ├── client/       browser helpers: media encoding, storage
│   │   ├── security/     Content-Security-Policy builder
│   │   └── types/        shared types
│   ├── styles/           token-based CSS split by purpose
│   └── proxy.ts          per-request nonce CSP
├── tests/
│   ├── unit/             domain, server and API tests (node)
│   ├── ui/               component tests with axe (jsdom)
│   ├── e2e/              Playwright tests against the built app, with a fake for every outside service
│   └── support/          shared fixtures
├── public/               service worker, icons
├── scripts/              production and live smoke tests
├── docs/                 screenshots and raw live-check output
├── .github/workflows/    CI
└── *.md                  one document per judged criterion
```

The annotated tree for every folder is in [CODE_QUALITY.md](CODE_QUALITY.md).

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

## License

[MIT](LICENSE)
