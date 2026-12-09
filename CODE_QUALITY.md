# Code quality

The limits and bans in the table below are enforced by commands that run in CI ([ci.yml](.github/workflows/ci.yml)). Structure and naming are conventions kept by review. The folder-by-folder code map is in [README.md](README.md#code-map).

## Source tree

```
src/
├── app/                 Next.js entry: layout, page, manifest and four API routes
│   └── api/             bridge · nearby · packet/verify · health (each wrapped by secureRoute)
├── proxy.ts             per-request nonce Content-Security-Policy
├── components/          one exported component per file
│   ├── bento/           home-page cards
│   ├── layout/          header, footer, toggles, phone action bar
│   ├── workbench/       text, photo, voice, location input and example pills
│   ├── results/         plan cards (loaded lazily)
│   ├── offline/         emergency card shown without a network
│   └── icons/           original SVG shapes
├── hooks/               all UI state and API calls
├── lib/
│   ├── domain/          pure decisions: no I/O, no framework
│   │   ├── emergency/   rules and cited first aid
│   │   ├── extraction/  rules-only reading and merging with Gemini's facts
│   │   ├── health/      medicine catalogue, interactions, symptom guidance
│   │   ├── civic/       hazard thresholds, guidance, fact-check and traffic evidence
│   │   ├── plan/        status, ranking and plan assembly
│   │   ├── trust/       highlights and verification timeline
│   │   ├── handoff/     FHIR, CAP, Open311 drafts
│   │   └── nearby · geo · sos
│   ├── server/          server-only: bridge, gemini, external clients, verification, media, nearby, handoff
│   ├── schemas/         Zod schemas for every input and external reply
│   ├── types/           types inferred from those schemas
│   ├── constants/       limits, emergency numbers, vocabulary, examples
│   ├── client/          browser-only helpers (fetch, storage, media encoding)
│   ├── i18n/            English and Hindi dictionaries
│   └── security/        Content-Security-Policy builder
└── styles/              token-based CSS
```

## Layer rules

Dependencies point one way: route → service → domain. ESLint (`no-restricted-imports` in [eslint.config.mjs](eslint.config.mjs)) fails the build if:

| This code                                       | imports                                    |
| ----------------------------------------------- | ------------------------------------------ |
| `src/lib/domain`                                | server, browser, component or hook modules |
| `src/components`, `src/hooks`, `src/lib/client` | `src/lib/server`                           |
| `src/lib/server`, `src/app/api`                 | component, hook or browser modules         |

## Measured size (9 December 2026)

| Measure                                              | Value                                      |
| ---------------------------------------------------- | ------------------------------------------ |
| TypeScript source files in `src`                     | 138                                        |
| Median file length                                   | 47 lines                                   |
| Longest source file                                  | 193 lines                                  |
| Longest function (blank lines and comments excluded) | at most 25 lines (ESLint limit)            |
| Stylesheets                                          | 10, the longest 239 lines                  |
| Exported components per file                         | one (private helpers stay with their user) |

## Enforced rules

| Rule                                                        | Limit                                                                                                | Enforced by                                                                                                                                               |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lines per function                                          | 25 (blank lines and comments excluded); tests are exempt, because a `describe` block is one function | ESLint `max-lines-per-function`, zero warnings                                                                                                            |
| Lines per TypeScript file                                   | 300                                                                                                  | ESLint `max-lines`                                                                                                                                        |
| Cyclomatic complexity / nesting / params / callbacks        | 10 / 3 / 4 / 3                                                                                       | ESLint `complexity`, `max-depth`, `max-params`, `max-nested-callbacks`                                                                                    |
| Magic numbers, nested ternaries, console, casts, `any`, `!` | none in `src`                                                                                        | `@typescript-eslint/no-magic-numbers`, `no-nested-ternary`, `no-console`, `consistent-type-assertions: never`, `no-explicit-any`, `no-non-null-assertion` |
| TypeScript                                                  | `strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`, `noImplicitReturns`    | [tsconfig.json](tsconfig.json)                                                                                                                            |
| Unused files, exports, dependencies                         | none                                                                                                 | `npm run knip`                                                                                                                                            |
| Formatting                                                  | Prettier                                                                                             | `npm run format:check`                                                                                                                                    |
| Extra rules                                                 | SonarJS recommended, type-aware typescript-eslint, Next core web vitals                              | [eslint.config.mjs](eslint.config.mjs)                                                                                                                    |

The 300-line limit for stylesheets is a convention; ESLint does not read CSS.

## Conventions

- Names say what a thing holds or does: `buildMapSearchLinks`, `medicineVerification.ts`, `place-card__links`. Booleans start with is, has, can or should. Words like `data` and `result` remain where they are a library or wire-format field (Zod's `parsed.data`, Upstash's `result`) and in the two typed fetch outcomes.
- Behaviour keys off typed fields (`evidence.kind`, `plan.status`), never string prefixes or ids.
- Failures are values: `fetchValidatedJson`, `callGeminiModel` and `postJson` return discriminated unions, so each failure path is explicit and tested.
- Every source file starts with a one-line comment saying what it owns.
- Shared constants (limits, emergency numbers, action urgency, HTTP statuses, error codes) live in [src/lib/constants](src/lib/constants).

## Deliberate choices

- **No barrel files.** [src/lib/constants](src/lib/constants) and [src/lib/types](src/lib/types) are folders with one file per concept, and code imports the file it needs (`@/lib/constants/limits`, `@/lib/types/bridgeTypes`). An `index.ts` nobody imports would be dead code, which `npm run knip` rejects.
- **Some files are under 25 lines on purpose.** One component per file; constants that several layers share (emergency numbers, action urgency, map tile host); hooks used by several components; Next.js files with fixed names (`page.tsx`, `proxy.ts`, `manifest.ts`); and `exampleTexts.ts`, kept apart so it stays out of the first download. Files that were one concept split in two have been merged ([firstAidGuides.ts](src/lib/domain/emergency/firstAidGuides.ts), [pacing.ts](src/lib/server/pacing.ts)).
- **`react-dom` is a dependency although no file in `src` imports it.** It is a required peer dependency of Next.js (see `peerDependencies` in Next's package.json), which uses it to render the app.

## Tool output

From the latest clean-clone run ([test-results.txt](test-results.txt) has the full log):

```
$ npm run format:check
All matched files use Prettier code style!
$ npm run lint          # eslint . --max-warnings 0
(no output: 0 errors, 0 warnings)
$ npm run typecheck     # tsc --noEmit
(no output: 0 errors)
$ npm run knip
(no output: nothing unused)
```

## Commands

```bash
npm run lint        # ESLint, --max-warnings 0
npm run typecheck   # tsc --noEmit
npm run knip        # unused files, exports, dependencies
npm run format:check
```
