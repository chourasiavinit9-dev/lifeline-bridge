# Gemini use

Gemini reads messy input and returns facts. It never decides safety: emergency rules, curated tables and public data decide, and AI output can only add to what they find.

## The call

| Item   | Detail                                                                                                                                                                                                         |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SDK    | `@google/genai`, [geminiClient.ts](src/lib/server/gemini/geminiClient.ts)                                                                                                                                      |
| Models | `GEMINI_MODEL` (comma-separated list); default `gemini-3.5-flash-lite`, `gemini-3.6-flash`, `gemini-3.5-flash`, `gemini-3.8-flash`, in that order ([modelFallback.ts](src/lib/server/gemini/modelFallback.ts)) |
| Calls  | one multimodal request per submission: fenced text, plus the photo and voice note as inline data                                                                                                               |
| Output | JSON only (`responseMimeType`), schema generated from the Zod schema with `z.toJSONSchema`, temperature 0, thinking level low                                                                                  |
| Time   | 12 s per call, 25 s for the whole extraction stage including retries ([limits.ts](src/lib/constants/limits.ts))                                                                                                |
| Cache  | per server instance, keyed by SHA-256 of language, text and media; 200 entries for 30 minutes ([aiExtractionService.ts](src/lib/server/gemini/aiExtractionService.ts))                                         |

## Prompt

The system instruction ([extractionPrompt.ts](src/lib/server/gemini/extractionPrompt.ts)) tells the model that everything between the fence markers, and every photo or audio part, is untrusted data. It asks the model to put photo text and the audio transcript in `mediaText`, to copy facts in the input's own words (so they can be highlighted), not to diagnose or advise, and to report its honest confidence and any injection attempt.

## Output schema

[aiExtractionSchema.ts](src/lib/schemas/aiExtractionSchema.ts): `mediaText`, `facts` (medicines, symptoms, conditions, civic events from an enum, places, claims and a one-sentence summary), `confidence` (0 to 1) and `isInjectionAttempt`. Output that fails the schema is rejected and the plan falls back to rules.

## Safety

| Risk                       | Control                                                                                                                                                                                               |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prompt injection           | control characters stripped, length capped, text fenced, injection patterns and the model's own flag checked ([promptSafety.ts](src/lib/server/gemini/promptSafety.ts))                               |
| Model misses an emergency  | emergency rules run on the typed text first, then again on `mediaText`, extracted symptoms and the summary; the second pass can only add ([bridgeService.ts](src/lib/server/bridge/bridgeService.ts)) |
| Model invents or mis-reads | facts are checked against the drug table and public data; what cannot be checked is flagged, never assumed                                                                                            |
| Low confidence or nothing  | confidence under 0.6, or no facts at all, gives status `review` ([planStatus.ts](src/lib/domain/plan/planStatus.ts))                                                                                  |
| Bad media                  | magic-byte and size checks before anything reaches the model ([mediaValidation.ts](src/lib/server/media/mediaValidation.ts))                                                                          |

## Failure behaviour

| Failure                                             | Result                                                |
| --------------------------------------------------- | ----------------------------------------------------- |
| No `GEMINI_API_KEY`                                 | rules-only plan; the ledger says AI is not configured |
| Busy (500, 502, 503, 504)                           | one retry after 600 ms, then the next model           |
| Model missing (404) or out of quota (429)           | next model at once                                    |
| Every model fails, or the 25 s budget is spent      | rules-only plan; the ledger says why                  |
| Auth error, bad request, timeout, network, bad JSON | not retried; rules-only plan                          |

On the free tier each model has its own quota, so heavy back-to-back use can exhaust all of them and plans fall back to rules (observed live, see [TESTING.md](TESTING.md)).

Tests: [modelFallback.test.ts](tests/unit/server/modelFallback.test.ts), [geminiClient.test.ts](tests/unit/server/geminiClient.test.ts), [bridgeServiceWithAi.test.ts](tests/unit/server/bridgeServiceWithAi.test.ts), [geminiApi.spec.ts](tests/e2e/geminiApi.spec.ts). Live check: `npm run smoke:live`.
