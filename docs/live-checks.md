# Live checks on production

Raw output of the checks run against https://lifeline-bridge.vercel.app. They are run by hand, never in CI, so CI never spends a Gemini key. The summary is in [TESTING.md](../TESTING.md#live-checks-on-production).

## Smoke test with real Gemini (8 December 2026)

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

## Full check in installed Chrome (9 December 2026)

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

## After adding the TomTom key and Upstash Redis (9 December 2026)

`/api/health` then reported `isTrafficConfigured: true`. One more live "Traffic jam" run in Chrome, at Mumbai (19.1197, 72.8468), with the console watched:

```
http=200 status=act aiMode=gemini events=traffic+accident
traffic evidence: status=warning | TomTom lists 149 current incident(s) within about 5 km, for example: road closed (Guru Nanak Marg → 28th Road).
route link shown: true
console errors: 0
```

TomTom's free key does cover the Traffic Incidents API. In a large city the count is always high, so the report names the single worst incident instead of listing them all. The Upstash variables are set on the demo. The owner confirmed in Upstash's Data Browser that `rate:…` keys are being written, so the shared limiter is live there. (A first attempt had the URL pasted with its quotes, which the app rejected and logged as `env_value_ignored`; correcting it fixed that.)
