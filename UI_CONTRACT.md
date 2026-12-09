# UI contract

The UI is replaceable: hooks own all state and API calls, components only render props, and CSS lives in token-based files. A restyle should touch only `src/components` and `src/styles`.

## Hook API

| Hook                                                                | Returns                                                                                                                                                                                                | Notes                                                                                                                                                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`useWorkbench(language)`](src/hooks/useWorkbench.ts)               | `{ text, setText, dictation, media, geolocation, applyExample(example), submit(), bridgeState }`                                                                                                       | Composes the hooks below; the page's single entry point                                                                                                                                                      |
| [`useBridge()`](src/hooks/useBridge.ts)                             | `{ state: BridgeState, submit(submission) }`                                                                                                                                                           | `BridgeState` = `idle` \| `loading` \| `success { plan, language, location? }` \| `error { errorKey }`; validates the response with `bridgePlanSchema` (loaded on first submit); saves the last plan locally |
| [`useDictation(language, onTranscript)`](src/hooks/useDictation.ts) | `{ isSupported, isListening, failure, start(), stop() }`; `failure` is `blocked`, `noSpeech`, `noMicrophone`, `offline` or `failed`                                                                    | Web Speech, `en-IN` / `hi-IN`; `isListening` mirrors the real recogniser                                                                                                                                     |
| [`useMediaAttachments()`](src/hooks/useMediaAttachments.ts)         | `{ photo, voiceNote, attachmentError, attachPhoto(file), attachVoiceNote(file), attachExamplePhoto(), clearPhoto(), clearVoiceNote() }`                                                                | Photos downscaled to JPEG ≤ 1600 px; voice notes ≤ 1 MB                                                                                                                                                      |
| [`useGeolocation()`](src/hooks/useGeolocation.ts)                   | `{ location, coordinates, requestLocation(), setExampleLocation(coordinates), dropExampleLocation() }`; an `unavailable` location carries `reason`: `blocked`, `noSignal`, `timedOut` or `unsupported` | Asks only on button press; an example’s demo city is marked `isExample`                                                                                                                                      |
| [`useNearbyHelp(coordinates)`](src/hooks/useNearbyHelp.ts)          | `NearbyState` = `needsLocation` \| `loading` \| `ready { places, isStale }` \| `unavailable`                                                                                                           | Ignores replies for an old location                                                                                                                                                                          |
| [`useSpeechReader(language)`](src/hooks/useSpeechReader.ts)         | `{ isSupported, isSpeaking, speak(lines), stop() }`                                                                                                                                                    | Never autoplays                                                                                                                                                                                              |
| [`useShareActions(message)`](src/hooks/useShareActions.ts)          | `{ isCopied, canShareNatively, copyMessage(), shareNatively() }`                                                                                                                                       | Nothing is sent automatically                                                                                                                                                                                |
| [`useOfflineSupport()`](src/hooks/useOfflineSupport.ts)             | `{ isOffline, lastPlan }`                                                                                                                                                                              | Registers `/sw.js` in production                                                                                                                                                                             |
| [`useLanguage()`](src/hooks/useLanguage.tsx)                        | `{ language, setLanguage(language), t(key, values?) }`                                                                                                                                                 | Inside `LanguageProvider`; English is bundled, Hindi loads on first use; `<html lang>` follows the text on screen                                                                                            |
| [`usePlanLanguage()`](src/hooks/usePlanLanguage.ts)                 | the `Language` the plan on screen was written in                                                                                                                                                       | Plan text is marked, spoken and shared in it, even after the toggle changes                                                                                                                                  |
| [`useAnimationPause()`](src/hooks/useAnimationPause.ts)             | `{ isPaused, togglePause() }`                                                                                                                                                                          | Remembered in this browser; sets `data-motion` on `<html>`                                                                                                                                                   |
| [`useBrowserFeature(detect)`](src/hooks/useBrowserFeature.ts)       | `boolean`                                                                                                                                                                                              | `false` on the server and first paint, so hydration matches                                                                                                                                                  |

## Component props

| Component                                                                               | Props                                                                                            |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `InputWorkbench`                                                                        | `{ workbench: Workbench }`                                                                       |
| `ExamplePills`                                                                          | `{ onPick(example: ExampleInput) }`                                                              |
| `ResultSection`                                                                         | `{ state: BridgeState }`, where a success state holds the plan and the location it was made with |
| `StatusCard`, `MessyToStructured`, `VerificationTimeline`                               | `{ plan: BridgePlan }`                                                                           |
| `ActionList`                                                                            | `{ plan: BridgePlan; location?: Coordinates }` (adds `RouteLink` for a traffic report)           |
| `RouteLink`                                                                             | `{ origin: Coordinates \| undefined }` (Google Maps driving directions)                          |
| `FirstAidCard`                                                                          | `{ guides: FirstAidGuide[] }` (renders nothing when empty)                                       |
| `NearbyHelpPanel`                                                                       | `{ state: NearbyState; origin?: Coordinates }`                                                   |
| `NearbyFallback`                                                                        | `{ origin: Coordinates }` (OpenStreetMap and Google Maps searches, 112 and 108)                  |
| `PlanBento` (lazy)                                                                      | `{ plan: BridgePlan; location?: Coordinates }`                                                   |
| `HeroCard`, `AboutCard`, `HowItWorksCard`, `SafetyCard`, `AppFooter`, `BackgroundBlobs` | none                                                                                             |
| `NearbyMap` (lazy)                                                                      | `{ origin; places; label }`                                                                      |
| `SosShareCard`                                                                          | `{ plan; location? }`                                                                            |
| `HandoffPanel`                                                                          | `{ handoffs: Handoffs }` (renders nothing when empty)                                            |
| `OfflineEmergencyCard`                                                                  | `{ lastPlan: BridgePlan \| null }`                                                               |
| `StickyActionBar`                                                                       | `{ isBusy; onBridge() }`                                                                         |
| `WaveformStrip`                                                                         | `{ isActive }`                                                                                   |
| `ResultErrorBoundary`                                                                   | `{ children }` (on a crash, an alert with Call 112 and 108)                                      |
| `InputTools`                                                                            | `{ workbench: Workbench }`                                                                       |
| `LifeLineApp`, `AppHeader`, `LanguageToggle`, `MotionToggle`, `Starburst`               | none                                                                                             |
| `StatusIcon`                                                                            | `{ name }`                                                                                       |

All props are `Readonly`, and every component lives in its own file named after it. API responses are documented in [API_DOCS.md](API_DOCS.md) and typed from [planSchemas.ts](src/lib/schemas/planSchemas.ts) and [nearbySchemas.ts](src/lib/schemas/nearbySchemas.ts).

## Design system: Volt Bento

Violet and lime blob cards on an ash page. Every shape is original CSS or SVG (an eight-point starburst and a waveform); no third-party images, characters or logos.

**Tokens** ([tokens.css](src/styles/tokens.css)): `--violet #7D39EB`, `--violet-deep #5B21B6`, `--lime #C6FF33`, `--ink #14121F`, `--ash #E9ECEF`, `--white #FFFFFF`, `--orange #FB5607`, `--red #B91C1C`.

**Allowed text pairs** (the only ones used): white on violet 5.7 · lime on violet 4.9 · ink on lime 15.6 · violet on lime 4.9 · white / lime on violet-deep 9.0 / 7.6 · ink on ash 15.6 · violet on white 5.7 · lime / white on ink 15.6 / 18.5 · white on red 6.5 · ink on orange 5.7. Never white on orange, never lime text on white or ash. Verified by axe in Chrome at six viewport sizes.

**Surfaces** set text colour and focus ring together: `.surface-lime` (ink, ink ring), `.surface-violet` (white, lime ring), `.surface-ink` (lime, lime ring), `.surface-white` (ink, violet ring), `.surface-red` (white, white ring).

**Type:** a rounded system stack (`ui-rounded`, no font download, so the CSP stays strict); display `clamp(2.2rem, …, 4rem)` at weight 900 with tight tracking; body 1rem/1.55.

**Shape:** blob cards with four-value radii (1.5–3 rem), pills and chips at 999 px, soft shadows, 8 px spacing grid, targets ≥ 44 px (48 px coarse).

**Status cards:** emergency = red with white text and a pulsing call pill; act = lime with ink text; review and degraded = ink with lime text plus an orange "needs review" chip (ink text). Status is always icon + text.

**Layout:** phone is one column with a sticky bottom bar (Call 112 + Bridge it); tablet ≥ 40 rem is two columns; desktop ≥ 64 rem is a 12-column bento (hero 7 / about 5, workbench 7 / examples + how-it-works 5, results below).

**Motion** ([motion.css](src/styles/motion.css)): rise-and-scale stagger, hero blob morph, slow starburst spin, drifting background blobs, lime glow on the main button, bouncing loading dots and waveform, results pop in, timeline line draws. Transform only (no opacity fades on content), all inside `prefers-reduced-motion: no-preference`. The header's "Pause animations" button ([MotionToggle.tsx](src/components/layout/MotionToggle.tsx)) sets `data-motion="paused"` on `<html>`, which removes all of it; a saved pause applies as soon as the page is interactive.

## Screenshots (real app, fake external APIs, reduced motion)

| State                         | Phone (390 × 844)                                           | Desktop (1280 × 800)                                            |
| ----------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| Home                          | [phone-home.png](docs/screenshots/phone-home.png)           | [desktop-home.png](docs/screenshots/desktop-home.png)           |
| Emergency                     | [phone-emergency.png](docs/screenshots/phone-emergency.png) | [desktop-emergency.png](docs/screenshots/desktop-emergency.png) |
| Act (flood, with nearby help) | [phone-act.png](docs/screenshots/phone-act.png)             | [desktop-act.png](docs/screenshots/desktop-act.png)             |
| Review (injection suspected)  | [phone-review.png](docs/screenshots/phone-review.png)       | [desktop-review.png](docs/screenshots/desktop-review.png)       |
| Degraded (AI down)            | [phone-degraded.png](docs/screenshots/phone-degraded.png)   | [desktop-degraded.png](docs/screenshots/desktop-degraded.png)   |

Map tiles are blocked in screenshots and tests, so the map panel shows markers on a plain background.
