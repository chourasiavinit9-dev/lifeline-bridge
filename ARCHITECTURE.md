# Architecture

LifeLine Bridge is a Next.js 16 (App Router) app. One page renders the client UI. Four API routes run on the Node.js runtime, and each is wrapped by the single [`secureRoute`](src/lib/server/secureRoute.ts).

## Layers

```
route (src/app/api/*/route.ts)        parse + validate (secureRoute) → call one service → shape response
  └─ service (src/lib/server/bridge)  orchestrates one request, never throws to the route
       ├─ extraction (src/lib/server/gemini)       sanitise, fence, one Gemini call, fallback, cache
       ├─ verification (src/lib/server/verification + external)  domain adapters + outbound clients
       └─ domain (src/lib/domain)     pure functions: rules, thresholds, plan, handoffs, SOS, highlights
client
  hooks (src/hooks)        all state + API calls (useWorkbench composes useBridge, useDictation, …)
  components (src/components)  presentational, props in / events out, Readonly props
```

## Request flow (`POST /api/bridge`)

1. `secureRoute`: per-client rate limit → `application/json` check → streamed body cap (3.6 MB) → `JSON.parse` → Zod ([requestSchemas.ts](src/lib/schemas/requestSchemas.ts)).
2. [bridgeService.ts](src/lib/server/bridge/bridgeService.ts): photos and voice notes are checked by magic bytes and decoded size ([mediaValidation.ts](src/lib/server/media/mediaValidation.ts)). Text is sanitised ([promptSafety.ts](src/lib/server/gemini/promptSafety.ts)).
3. Emergency rules on the typed text ([emergencyRules.ts](src/lib/domain/emergency/emergencyRules.ts)).
4. Extraction stage ([extractionStage.ts](src/lib/server/bridge/extractionStage.ts)): a cached or fresh Gemini extraction, merged with rule-based facts. Any failure falls back to rules only, with the reason recorded in the ledger.
5. Emergency rules again on `mediaText` (text read from the photo or heard in the audio), merged so they can only add.
6. Domain adapters run in parallel ([domainAdapters.ts](src/lib/server/verification/domainAdapters.ts)). Each returns `{ evidence, actions, ledger }`.
7. Plan builder ([planBuilder.ts](src/lib/domain/plan/planBuilder.ts)) decides status from typed signals, ranks actions and adds first aid. The handoff builder attaches FHIR, CAP and Open311 drafts and the signed QR packet.

## Failure modes

| Failure                                                      | Behaviour                                                                                                                                                                                                        | Where                                                                                                                       |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| No `GEMINI_API_KEY`                                          | `degraded` plan from keyword rules; ledger says "AI not configured"                                                                                                                                              | [aiExtractionService.ts](src/lib/server/gemini/aiExtractionService.ts)                                                      |
| Gemini busy (500/502/503/504)                                | retry once after 600 ms, then the next model                                                                                                                                                                     | [modelFallback.ts](src/lib/server/gemini/modelFallback.ts)                                                                  |
| Gemini model missing (404) or out of quota (429)             | skip to the next model at once; after the 25 s budget, `degraded`                                                                                                                                                | [geminiClient.ts](src/lib/server/gemini/geminiClient.ts)                                                                    |
| Gemini auth, bad request, timeout, invalid JSON              | never retried, `degraded`                                                                                                                                                                                        | [geminiClient.ts](src/lib/server/gemini/geminiClient.ts)                                                                    |
| Gemini puts a spoken emergency in facts, not `mediaText`     | emergency rules also run on extracted symptoms and summary                                                                                                                                                       | [bridgeService.ts](src/lib/server/bridge/bridgeService.ts)                                                                  |
| Nothing extracted at all                                     | plan is `review`, never a verified `act`                                                                                                                                                                         | [planStatus.ts](src/lib/domain/plan/planStatus.ts)                                                                          |
| Open-Meteo / USGS / Fact Check down (or no Fact Check key)   | evidence `unavailable` (or `unverified` with the reason), plan still built                                                                                                                                       | [fetchValidatedJson.ts](src/lib/server/external/fetchValidatedJson.ts)                                                      |
| No location shared                                           | weather, air and quake checks become `unverified` "share your location"                                                                                                                                          | [civicHazardChecks.ts](src/lib/server/verification/civicHazardChecks.ts)                                                    |
| No TomTom key, no location, TomTom error or unexpected reply | the traffic report is `unverified` or `unavailable` with that reason; advice and drafts still built                                                                                                              | [tomtomClient.ts](src/lib/server/external/tomtomClient.ts)                                                                  |
| Overpass at capacity or down                                 | two parallel waves of public mirrors (5 s each) → Nominatim → last good answer for the ~110 m cell, marked stale (24 h) → `isUnavailable`, and the UI offers OpenStreetMap and Google Maps searches plus 112/108 | [nearbyService.ts](src/lib/server/nearby/nearbyService.ts), [NearbyFallback.tsx](src/components/results/NearbyFallback.tsx) |
| Any unexpected exception                                     | logged with request id, generic 500 that ends "call 112"                                                                                                                                                         | [secureRoute.ts](src/lib/server/secureRoute.ts)                                                                             |
| A crash while showing a plan, or its code fails to load      | an alert replaces the plan with Call 112 and Call 108 buttons                                                                                                                                                    | [ResultErrorBoundary.tsx](src/components/results/ResultErrorBoundary.tsx)                                                   |
| Browser offline                                              | service worker serves the app shell; emergency numbers and the last plan show                                                                                                                                    | [public/sw.js](public/sw.js), [useOfflineSupport.ts](src/hooks/useOfflineSupport.ts)                                        |

## Design decisions

- **Rules before AI, and AI can only add.** Emergencies are found by deterministic, tested rules on the raw text and again on what Gemini read, heard or extracted as symptoms. A confident model can't talk the plan out of an emergency.
- **Low thinking for extraction.** Gemini 3 models think by default; extraction needs reading, not reasoning, so `thinkingLevel: LOW` keeps answers inside the server deadline (live, it fixed repeated HTTP 504s).
- **Optional shared rate limits.** Upstash Redis REST counts per route and client when configured; any Redis error falls back to in-memory counts, so a store outage never blocks people.
- **Gemini extracts and never decides.** The model returns facts, `mediaText`, confidence and an injection flag. Actions come from curated, cited tables and live sources, so every action can point to evidence.
- **One multimodal call per submission.** Text, photo and voice go in one structured request (`responseJsonSchema` from the Zod schema via `z.toJSONSchema`), which halves latency and cost compared with separate OCR and transcription calls.
- **Typed evidence, never string prefixes.** Behaviour keys off `evidence.kind` and `status`. Ids are only used for linking actions to evidence.
- **Domain adapters behind one interface.** Health and civic share `isRelevant` and `verify`, so a new domain is one object in [domainAdapters.ts](src/lib/server/verification/domainAdapters.ts).
- **Failures are values.** `fetchValidatedJson`, `callGeminiModel` and `postJson` return discriminated unions instead of throwing, so every degraded path is explicit and tested.
- **No test seams in product logic.** E2E points every outbound host at a local fake through a single `EXTERNAL_API_BASE_URL_OVERRIDE` ([externalEndpoints.ts](src/lib/server/external/externalEndpoints.ts)), so Gemini's 503 fallback runs end to end without mocks in the code.
- **Nonce CSP over `unsafe-inline`.** [src/proxy.ts](src/proxy.ts) issues a per-request nonce. The page is rendered per request (`connection()`) so the nonce applies. Inline styles are avoided. The QR is drawn as SVG paths, not `innerHTML`. Files the proxy skips get a fixed CSP from [next.config.ts](next.config.ts).
- **A plan owns its context.** It keeps the coordinates and language it was made with, so nearby help, map links, the SOS message and the Listen voice cannot change under the person. An example's demo city is labelled "Example location" and is dropped as soon as they type, dictate, attach a file or pick an example without one.
- **Nominatim only as a fallback.** Its public server is a shared, volunteer-funded resource, so it is asked only when Overpass fails, within its usage policy, and one request that fails ends that lookup ([nominatimClient.ts](src/lib/server/external/nominatimClient.ts)).
- **A browser refusal is explained, not swallowed.** A blocked location or microphone, a timeout or silence each shows its own message with what to try; a precise position that times out is retried once as a coarse one ([useGeolocation.ts](src/hooks/useGeolocation.ts), [useDictation.ts](src/hooks/useDictation.ts)).
- **An example finishes loading before it is sent.** Example text and the example photo load lazily; a press of Bridge it before they arrive waits for them instead of sending a half-filled request ([useWorkbench.ts](src/hooks/useWorkbench.ts)).
- **No invented traffic.** TomTom's empty list leaves a report unverified rather than "clear", and the Maps link opens directions without claiming to avoid anything.
- **Hydration-safe browser features.** Speech, share, language and connectivity are read with `useSyncExternalStore`, so the server and the first client render match.

Efficiency numbers are in [EFFICIENCY.md](EFFICIENCY.md), enforced code rules in [CODE_QUALITY.md](CODE_QUALITY.md), and Gemini details in [AI.md](AI.md).
