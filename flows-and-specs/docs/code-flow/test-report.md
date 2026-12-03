# Code Flow Test Report

Date: 2026-12-03

## Environment

| Item | Value |
|---|---|
| Node.js | v24.19.0 |
| VS Code Extension Host | 1.149.0 |
| UI test VS Code | 1.149.0 stable |
| Dart extension | 3.148.0 |
| ChromeDriver | 150.0.7871.124 |
| ExTester | 8.30.0 |
| Dart SDK | 3.13.2 |
| Platform | linux |

## Commands and results

| Command | Result |
|---|---|
| `npm run check` | PASSED — type checks, lint, 84 files / 656 tests |
| `npm run test:integration` / `npm run test:providers` | PASSED — 63 tests |
| `npm run test:ui` | PASSED — 3 instrumented UI tests |
| `npm run benchmark:codeflow` | PASSED — synthetic graph benchmark |
| `npm run test:visual` | Not implemented as a separate snapshot suite; screenshots are captured by ExTester |

## Real-provider coverage

- Dart: call hierarchy, call-site/body entry, complete source, implementation candidates, recursion, real implementation expansion, project symbols/preview/callers/references.
- TypeScript: controller → use case → repository implementation → data source, project symbols/preview, interface candidates.
- React TypeScript: event handler source, service → validator/HTTP client.
- JavaScript: CommonJS/ESM functions, arrow function, dynamic unresolved call.
- End-to-end host scenarios E2E-01..E2E-07 pass, including manual cross-project binding at the API/host level.

## Instrumented UI coverage

`ui-test/codeflow.test.ts` runs the packaged extension in an isolated VS Code instance:

1. Opens the real iKanban panel and verifies the project/reading workspace.
2. Selects a Dart file and symbol through the project tree, starts a flow, switches to Graph Mode, pins a function, enters Reading Mode and Focus Mode.
3. Verifies the Reading and Focus controls remain visible.

Screenshots: `docs/code-flow/evidence/2026-12-03/`.

## Failed or blocked items

| Item | Status | Reason |
|---|---|---|
| E2E-07 multi-project manual relationship | PASSED | Manual cross-project binding API and host scenario pass |
| E2E-06 full five-level/back-forward sequence | PENDING HUMAN REVIEW | UI test covers graph/reading/focus, not the full sequence |
| Light/High Contrast screenshots | PENDING HUMAN REVIEW | Only Dark theme was captured |
| Visual snapshot comparison | NOT IMPLEMENTED | Stable-component snapshot baselines were not created |
| Provider performance benchmark | PARTIAL | Synthetic engine benchmark only; real provider timings are observed test durations, not a controlled benchmark |
| Human acceptance | PENDING HUMAN REVIEW | Human session not yet performed |

## Classification

Automated host, provider and UI suites pass for the covered scenarios. Mandatory
full visual/theme coverage and human acceptance remain outstanding. The feature
is therefore **not** declared fully complete.
