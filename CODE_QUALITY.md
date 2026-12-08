# Code quality

The limits and bans in the table below are enforced by commands that run in CI ([ci.yml](.github/workflows/ci.yml)). Structure and naming are conventions kept by review. The folder-by-folder code map is in [README.md](README.md#code-map).

Dependencies point one way: route → service → domain. Domain code imports nothing from `server`.

## Measured size (9 December 2026)

| Measure                                              | Value                                      |
| ---------------------------------------------------- | ------------------------------------------ |
| TypeScript source files in `src`                     | 135                                        |
| Median file length                                   | 43 lines                                   |
| Longest source file                                  | 182 lines                                  |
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

## Two deliberate choices

- **No barrel files.** [src/lib/constants](src/lib/constants) and [src/lib/types](src/lib/types) are folders with one file per concept, and code imports the file it needs (`@/lib/constants/limits`, `@/lib/types/bridgeTypes`). An `index.ts` nobody imports would be dead code, which `npm run knip` rejects.
- **`react-dom` is a dependency although no file in `src` imports it.** It is a required peer dependency of Next.js (see `peerDependencies` in Next's package.json), which uses it to render the app.

## Commands

```bash
npm run lint        # ESLint, --max-warnings 0
npm run typecheck   # tsc --noEmit
npm run knip        # unused files, exports, dependencies
npm run format:check
```
