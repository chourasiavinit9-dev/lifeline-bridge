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

1. **Emergency rules first.** Nine curated rules (English, Hindi, Hinglish) run on the raw text before any AI call, and again on the text Gemini read from a photo or heard in a voice note. The second pass can only add emergencies. AI output can never remove or downgrade one.
2. **One Gemini call** reads text, photo and voice together and returns Zod-validated facts plus its confidence and an injection flag. On 503 or 429 it retries once, then tries the next model, and then falls back to curated keyword rules.
3. **Verification by domain adapter.** Health facts are checked against a curated drug-interaction table with Indian brand aliases. Civic facts are checked against Open-Meteo (IMD rain and heat thresholds, CPCB AQI), the USGS earthquake feed and Google Fact Check Tools. Every check produces an evidence item that names its source. Anything that couldn't be checked is flagged, never assumed.
4. **Plan builder.** It ranks actions by urgency, links each action to its evidence and decides the status:

| Signal (checked in this order)                            | Status      | What the person sees                                           |
| --------------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| Any emergency rule fired (text, photo or voice)           | `emergency` | Red card, "Call 108/112" pill, numbered first aid with sources |
| Gemini unavailable (no key, all models busy, or an error) | `degraded`  | Ink card, orange "needs review" chip, rules-only plan          |
| Prompt injection suspected, or Gemini confidence < 0.6    | `review`    | Ink card, orange "needs review" chip                           |
| Otherwise                                                 | `act`       | Lime card, verified ranked actions                             |

Context also changes what runs: a shared location adds weather, air-quality and earthquake checks plus nearby help. A rumour adds fact-checks. Medicines add interaction and duplicate-ingredient checks. Emergencies add first aid. Health plans get a FHIR bundle and a signed clinician QR. Civic plans get CAP 1.2 and Open311 drafts.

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
     ┌────────────────────┐  503/429 → retry → next model → rules-only
     │ 2. Gemini (1 call)  │── text read from photo / heard in audio ─┘
     │    cached by hash   │
     └─────────┬──────────┘
               ▼
     ┌────────────────────┐  health: drug table   civic: Open-Meteo · USGS · Fact Check
     │ 3. domain adapters  │  every source → evidence item (or flagged unverified)
     └─────────┬──────────┘
               ▼
     ┌────────────────────┐  status · ranked actions · first aid · ledger
     │ 4. plan builder     │  + FHIR / CAP / Open311 drafts + signed QR packet
     └─────────┬──────────┘
               ▼
   UI: status card · actions · nearby help (Overpass + lazy map) · SOS share
       · messy-to-structured highlights · "Why should I trust this?" timeline
       · Listen (speech) · offline emergency card (PWA)
```

## Assumptions

- Users are in India: emergency numbers are 112, 108 (ambulance), 100 (police), 101 (fire) and Tele-MANAS 14416. Thresholds follow IMD and CPCB.
- Gemini helps reading but is never trusted to decide safety. Rules and sources decide, and AI facts are merged with rule matches, not swapped for them.
- The curated drug table is deliberately small and cited. Unknown medicines are flagged "ask a pharmacist", never guessed.
- Location is optional and used only for the request. Nothing is stored on the server; the last plan stays only in the browser (for the offline card).
- Nothing is sent on the person's behalf: SOS links only open WhatsApp or SMS with text filled in, and handoffs are drafts.
- The in-memory cache and rate limiter are per server instance (documented in [SECURITY.md](SECURITY.md)).

## Google services used

| Service                                                                      | Where                                                                                    |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Gemini API (`@google/genai`, structured JSON output, inline image and audio) | [src/lib/server/gemini/geminiClient.ts](src/lib/server/gemini/geminiClient.ts)           |
| Google Fact Check Tools API (optional key)                                   | [src/lib/server/external/factCheckClient.ts](src/lib/server/external/factCheckClient.ts) |

## Code map

| Folder                                    | Responsibility                                                                  | Entry file                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `src/app/api`                             | Four routes, all wrapped by `secureRoute`                                       | [bridge/route.ts](src/app/api/bridge/route.ts)                         |
| `src/lib/server`                          | Route wrapper, rate limiter, logger, CSP, LRU cache                             | [secureRoute.ts](src/lib/server/secureRoute.ts)                        |
| `src/lib/server/bridge`                   | Orchestrates one request top to bottom                                          | [bridgeService.ts](src/lib/server/bridge/bridgeService.ts)             |
| `src/lib/server/gemini`                   | Prompt safety, single Gemini call, model fallback, cache                        | [aiExtractionService.ts](src/lib/server/gemini/aiExtractionService.ts) |
| `src/lib/server/external`                 | One fetch helper plus a client per outbound service                             | [fetchValidatedJson.ts](src/lib/server/external/fetchValidatedJson.ts) |
| `src/lib/server/verification`             | Health and civic domain adapters                                                | [domainAdapters.ts](src/lib/server/verification/domainAdapters.ts)     |
| `src/lib/domain`                          | Pure logic: rules, thresholds, plan, SOS, handoffs, highlights, timeline        | [plan/planBuilder.ts](src/lib/domain/plan/planBuilder.ts)              |
| `src/lib/schemas` · `types` · `constants` | One place each for Zod schemas, shared types and constants                      | [planSchemas.ts](src/lib/schemas/planSchemas.ts)                       |
| `src/hooks`                               | All UI state and API calls                                                      | [useWorkbench.ts](src/hooks/useWorkbench.ts)                           |
| `src/components`                          | Presentational components only                                                  | [LifeLineApp.tsx](src/components/LifeLineApp.tsx)                      |
| `src/styles`                              | Token-based CSS (tokens, base, layout, components, results, motion, responsive) | [tokens.css](src/styles/tokens.css)                                    |
| `tests`                                   | Unit (node), UI (jsdom + axe), E2E (Playwright + axe, fake external APIs)       | [tests/e2e/uiFlows.spec.ts](tests/e2e/uiFlows.spec.ts)                 |

## Setup

```bash
npm ci
cp .env.example .env.local   # add GEMINI_API_KEY (optional: FACT_CHECK_API_KEY, PACKET_SIGNING_SECRET)
npm run dev                  # http://localhost:3000
```

Without `GEMINI_API_KEY` the app still runs in degraded, rules-only mode.

## Test commands

```bash
npm run lint            # ESLint, zero warnings (size and complexity limits enforced)
npm run typecheck       # strict TypeScript
npm run test:coverage   # 288 unit and component tests, 98% branch coverage
npm run build && PW_CHANNEL=chrome npm run test:e2e   # 57 Playwright tests, external APIs faked
npm run knip            # unused files, exports, dependencies
npm run smoke:live      # optional: real Gemini against a local server started with your key
```

CI runs format, lint, typecheck, knip, coverage, `npm audit --audit-level=high`, build and E2E on every push ([ci.yml](.github/workflows/ci.yml)).

## Documentation

[ARCHITECTURE.md](ARCHITECTURE.md) · [SECURITY.md](SECURITY.md) · [TESTING.md](TESTING.md) · [ACCESSIBILITY.md](ACCESSIBILITY.md) · [API_DOCS.md](API_DOCS.md) · [PROBLEM_ALIGNMENT.md](PROBLEM_ALIGNMENT.md) · [UI_CONTRACT.md](UI_CONTRACT.md) · [test-results.txt](test-results.txt)

General guidance only, not medical advice. If anyone is in danger, call 112.
