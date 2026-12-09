# API

All routes go through [`secureRoute`](src/lib/server/secureRoute.ts). No route needs authentication, because the app has no accounts and stores nothing. Every response carries `Cache-Control: no-store` and `X-Request-Id`.

## Shared error shape

```json
{
  "error": "VALIDATION_FAILED",
  "message": "The request did not match the expected format.",
  "issues": [{ "path": "text", "message": "…" }]
}
```

| Status | `error`                  | When                                                                                    |
| ------ | ------------------------ | --------------------------------------------------------------------------------------- |
| 400    | `VALIDATION_FAILED`      | Zod rejected the body or query (`issues` lists field paths)                             |
| 400    | `INVALID_JSON`           | Body is not JSON                                                                        |
| 400    | `MEDIA_REJECTED`         | Photo or voice note is too large, or its bytes are not a supported type (`/api/bridge`) |
| 413    | `PAYLOAD_TOO_LARGE`      | Body over the route's cap                                                               |
| 415    | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` is not `application/json`                                                |
| 429    | `RATE_LIMITED`           | Over the per-client limit; `Retry-After` header in seconds                              |
| 500    | `INTERNAL_ERROR`         | Unexpected failure; message ends "If anyone is in danger, call 112."                    |

Messages are fixed strings from [apiErrors.ts](src/lib/constants/apiErrors.ts). Internal error text never reaches the client.

## `POST /api/bridge`

Turns messy input into a plan. Limit: 10 requests/min per client, 3.6 MB body.

Request ([`bridgeRequestSchema`](src/lib/schemas/requestSchemas.ts)): at least one of `text`, `image` or `audio`.

```json
{
  "text": "Dadaji takes Warf 5 mg and Ecosprin 75. Feeling dizzy.",
  "language": "en",
  "location": { "latitude": 19.076, "longitude": 72.8777 },
  "image": { "base64": "<base64 JPEG/PNG/WebP, ≤1.5 MB decoded>" },
  "audio": { "base64": "<base64 WebM/Ogg/WAV/MP4/MP3, ≤1 MB decoded>" }
}
```

| Field                          | Type                      | Rules                                                   |
| ------------------------------ | ------------------------- | ------------------------------------------------------- |
| `text`                         | string                    | ≤ 4000 characters, default `""`                         |
| `language`                     | `"en" \| "hi"`            | default `"en"`; language of the plan text               |
| `location`                     | `{ latitude, longitude }` | optional; −90..90 and −180..180                         |
| `image.base64`, `audio.base64` | base64 string             | optional; type decided by magic bytes, not by any label |

Response `200` ([`bridgePlanSchema`](src/lib/schemas/planSchemas.ts), re-validated by the client):

```json
{
  "status": "emergency | act | review | degraded",
  "headline": "Emergency: call 108 now",
  "safetyNet": "If anyone is in danger, call 112.",
  "domains": ["health"],
  "facts": {
    "medicines": ["Warf 5 mg"],
    "symptoms": [],
    "conditions": [],
    "civicEvents": [],
    "places": [],
    "claims": [],
    "summary": "…"
  },
  "emergencies": [
    {
      "ruleId": "chestPain",
      "title": "…",
      "firstAction": "…",
      "matchedPhrase": "chest pain",
      "emergencyNumber": "108"
    }
  ],
  "actions": [
    {
      "id": "emergency-chestPain",
      "rank": 1,
      "kind": "call | do | avoid | check",
      "text": "…",
      "evidenceIds": ["rule-chestPain"]
    }
  ],
  "evidence": [
    {
      "id": "…",
      "kind": "emergencyRule | drugInteraction | duplicateIngredient | medicineCatalog | weather | airQuality | earthquake | factCheck | curatedGuidance",
      "status": "confirmed | warning | clear | unverified | unavailable",
      "source": "…",
      "sourceUrl": "https://…",
      "summary": "…"
    }
  ],
  "ledger": [
    {
      "stage": "rules | extraction | verification | plan",
      "label": "…",
      "outcome": "pass | warning",
      "source": "…"
    }
  ],
  "firstAid": [
    {
      "ruleId": "chestPain",
      "title": "…",
      "steps": ["Call 108 …"],
      "source": "…",
      "sourceUrl": "https://…"
    }
  ],
  "handoffs": {
    "fhirBundleJson": "…",
    "capAlertXml": "…",
    "open311Json": "…",
    "clinicianPacket": "<payload>.<signature>"
  },
  "sourceText": "typed text + text read from photo/audio",
  "aiMode": "gemini | rules",
  "isFromCache": false,
  "isInjectionSuspected": false,
  "createdAt": "2026-12-08T10:00:00.000Z"
}
```

Tests: [bridgeRoute.test.ts](tests/unit/api/bridgeRoute.test.ts), [bridgeServiceWithAi.test.ts](tests/unit/server/bridgeServiceWithAi.test.ts), [bridgeApi.spec.ts](tests/e2e/bridgeApi.spec.ts), [geminiApi.spec.ts](tests/e2e/geminiApi.spec.ts).

## `POST /api/nearby`

Hospitals, clinics, pharmacies, police and fire stations within 5 km, from OpenStreetMap (Overpass, with Nominatim as a second source). Limit: 20/min, 16 KB.

Request: `{ "latitude": 28.61, "longitude": 77.21 }`

Response `200` ([`nearbyResponseSchema`](src/lib/schemas/nearbySchemas.ts)), at most 12 places, nearest first:

```json
{
  "places": [
    {
      "id": "node-1",
      "name": "City Hospital",
      "category": "hospital | clinic | pharmacy | police | fireStation",
      "distanceKm": 0.42,
      "latitude": 28.61,
      "longitude": 77.2,
      "callNumber": "108",
      "isOwnPhone": false,
      "directionsUrl": "https://www.openstreetmap.org/directions?…"
    }
  ],
  "isUnavailable": false,
  "isFromCache": false,
  "isStale": false
}
```

Lookup layers: a fresh cache per ~110 m cell (10 min) → public Overpass mirrors in two parallel waves (5 s each) → Nominatim searches for hospitals, pharmacies and police in a box around the point (at most 1 request/s, cached 24 h) → the last good answer for the cell (up to 24 h, `isStale: true`) → `{ "places": [], "isUnavailable": true }` with `200`. The UI then offers OpenStreetMap and Google Maps searches for hospitals, pharmacies and police stations at the user's coordinates, plus 112 and 108. No place is ever invented. `callNumber` is the place's own phone when OpenStreetMap has one, otherwise 108 (hospital or clinic), 100 (police), 101 (fire) or 112 (pharmacy).

Tests: [handoffAndNearbyServer.test.ts](tests/unit/server/handoffAndNearbyServer.test.ts), [lifeSavingApi.spec.ts](tests/e2e/lifeSavingApi.spec.ts).

## `POST /api/packet/verify`

Checks the clinician QR packet. Limit: 30/min, 16 KB.

Request: `{ "packet": "<base64url payload>.<base64url HMAC>" }`

Response `200`: `{ "isValid": true, "payload": { "v": 1, "issuedAt": "…", "status": "…", "medicines": [], "conditions": [], "symptoms": [], "emergencies": [], "warnings": [] } }`, or `{ "isValid": false }` for any edited payload or signature, or when no signing secret is set.

## `GET /api/health`

Liveness check. Limit: 60/min. Response: `{ "status": "ok", "isAiConfigured": true, "isFactCheckConfigured": false, "isTrafficConfigured": false, "time": "…" }`. It reports only whether keys are set, never their values.
