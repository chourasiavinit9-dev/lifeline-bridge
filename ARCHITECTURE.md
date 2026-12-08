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

| Failure                                         | Behaviour                                                                                                   | Where                                                                                |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| No `GEMINI_API_KEY`                             | `degraded` plan from keyword rules; ledger says "AI not configured"                                         | [aiExtractionService.ts](src/lib/server/gemini/aiExtractionService.ts)               |
| Gemini 503/429                                  | retry once after 600 ms backoff, then the next model, then `degraded`                                       | [modelFallback.ts](src/lib/server/gemini/modelFallback.ts)                           |
| Gemini auth, bad request, timeout, invalid JSON | never retried, `degraded`                                                                                   | [geminiClient.ts](src/lib/server/gemini/geminiClient.ts)                             |
| Open-Meteo / USGS / Fact Check down             | evidence `unavailable`, plan still built                                                                    | [fetchValidatedJson.ts](src/lib/server/external/fetchValidatedJson.ts)               |
| No location shared                              | weather, air and quake checks become `unverified` "share your location"                                     | [civicHazardChecks.ts](src/lib/server/verification/civicHazardChecks.ts)             |
| Overpass at capacity or down                    | next public mirror is tried; if all fail, `{ isUnavailable: true }` and the UI tells the person to call 112 | [overpassClient.ts](src/lib/server/external/overpassClient.ts)                       |
| Any unexpected exception                        | logged with request id, generic 500 that ends "call 112"                                                    | [secureRoute.ts](src/lib/server/secureRoute.ts)                                      |
| Browser offline                                 | service worker serves the app shell; emergency numbers and the last plan show                               | [public/sw.js](public/sw.js), [useOfflineSupport.ts](src/hooks/useOfflineSupport.ts) |

## Design decisions

- **Rules before AI, and AI can only add.** Emergencies are found by deterministic, tested rules on the raw text and on media text. A confident model can't talk the plan out of an emergency.
- **Gemini extracts and never decides.** The model returns facts, `mediaText`, confidence and an injection flag. Actions come from curated, cited tables and live sources, so every action can point to evidence.
- **One multimodal call per submission.** Text, photo and voice go in one structured request (`responseJsonSchema` from the Zod schema via `z.toJSONSchema`), which halves latency and cost compared with separate OCR and transcription calls.
- **Typed evidence, never string prefixes.** Behaviour keys off `evidence.kind` and `status`. Ids are only used for linking actions to evidence.
- **Domain adapters behind one interface.** Health and civic share `isRelevant` and `verify`, so a new domain is one object in [domainAdapters.ts](src/lib/server/verification/domainAdapters.ts).
- **Failures are values.** `fetchValidatedJson`, `callGeminiModel` and `postJson` return discriminated unions instead of throwing, so every degraded path is explicit and tested.
- **No test seams in product logic.** E2E points every outbound host at a local fake through a single `EXTERNAL_API_BASE_URL_OVERRIDE` ([externalEndpoints.ts](src/lib/server/external/externalEndpoints.ts)), so Gemini's 503 fallback runs end to end without mocks in the code.
- **Nonce CSP over `unsafe-inline`.** [src/proxy.ts](src/proxy.ts) issues a per-request nonce. The page is rendered per request (`connection()`) so the nonce applies. Inline styles are avoided. The QR is drawn as SVG paths, not `innerHTML`.
- **Hydration-safe browser features.** Speech, share, language and connectivity are read with `useSyncExternalStore`, so the server and the first client render match.

## Efficiency

| Measure                 | Value                                                                                                | How it was measured                                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI calls per submission | 1 (0 on a cache hit)                                                                                 | [geminiClient.ts](src/lib/server/gemini/geminiClient.ts), cache test in [bridgeServiceWithAi.test.ts](tests/unit/server/bridgeServiceWithAi.test.ts)                                                    |
| AI cache                | per-instance LRU, 200 entries, 30 min, SHA-256 of language + text + media                            | [aiExtractionService.ts](src/lib/server/gemini/aiExtractionService.ts)                                                                                                                                  |
| Nearby cache            | per-instance LRU, 200 cells of ~110 m, 10 min                                                        | [nearbyService.ts](src/lib/server/nearby/nearbyService.ts)                                                                                                                                              |
| Live checks             | only the ones the detected events need, run in parallel; one forecast call serves both rain and heat | [civicHazardChecks.ts](src/lib/server/verification/civicHazardChecks.ts)                                                                                                                                |
| First-load JavaScript   | 188 KB gzipped (8 scripts); most of it is the React and Next.js runtime                              | gzip of every `<script src>` on `/` from `next start` (local measurement, December 2026)                                                                                                                |
| Kept out of first load  | Leaflet map, `qrcode`, Zod schemas                                                                   | `next/dynamic` and `import()` in [NearbyHelpPanel.tsx](src/components/results/NearbyHelpPanel.tsx), [HandoffPanel.tsx](src/components/results/HandoffPanel.tsx), [useBridge.ts](src/hooks/useBridge.ts) |
| CSS                     | 4.1 KB gzipped, no framework                                                                         | same measurement                                                                                                                                                                                        |
| Animations              | CSS only, `transform`/`opacity` on decorative layers, none under `prefers-reduced-motion`            | [motion.css](src/styles/motion.css)                                                                                                                                                                     |
| Photos                  | downscaled in the browser to ≤1600 px JPEG before upload                                             | [mediaEncoding.ts](src/lib/client/mediaEncoding.ts)                                                                                                                                                     |

## Code quality, as enforced

| Rule                                                        | Limit                                                                                             | Enforced by                                                                                                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lines per function                                          | 25 (blank lines and comments excluded)                                                            | ESLint `max-lines-per-function`, zero warnings                                                                                                            |
| Lines per file                                              | 300 (largest source file: 184)                                                                    | ESLint `max-lines`                                                                                                                                        |
| Cyclomatic complexity / nesting / params                    | 10 / 3 / 4                                                                                        | ESLint `complexity`, `max-depth`, `max-params`                                                                                                            |
| Magic numbers, nested ternaries, console, casts, `any`, `!` | none                                                                                              | `@typescript-eslint/no-magic-numbers`, `no-nested-ternary`, `no-console`, `consistent-type-assertions: never`, `no-explicit-any`, `no-non-null-assertion` |
| TypeScript                                                  | `strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`, `noImplicitReturns` | [tsconfig.json](tsconfig.json)                                                                                                                            |
| Unused files, exports, dependencies                         | none                                                                                              | `knip` in CI                                                                                                                                              |
| Formatting                                                  | Prettier                                                                                          | `npm run format:check` in CI                                                                                                                              |
| Extra rules                                                 | SonarJS recommended, type-aware typescript-eslint, Next core web vitals                           | [eslint.config.mjs](eslint.config.mjs)                                                                                                                    |
