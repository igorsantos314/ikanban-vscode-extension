# Code Flow Instrumented Validation Report

Date: 2026-12-03

## Environment

| Item | Value |
|---|---|
| Node.js | v24.19.0 |
| Provider Extension Host | VS Code 1.149.0 |
| UI Extension Host | VS Code 1.149.0 stable |
| Dart extension | 3.148.0 |
| ChromeDriver | 150.0.7871.124 |
| ExTester | 8.30.0 (Apache-2.0) |
| Dart SDK | 3.13.2 |
| Display | `:0` available; Xvfb not required in this environment |

## Dependency evaluation

`vscode-extension-tester@8.30.0` was selected for real VS Code UI and webview
automation. It is Apache-2.0, maintained, and provides WebView/page-object
support. It adds Selenium/ChromeDriver and transitive packages. npm reported
engine warnings for Selenium under Node 24.19.0 and 10 audit findings (7
moderate, 2 high, 1 critical) in the dependency tree. The UI suite worked in the
isolated environment, but dependency upgrades should be reviewed before
production/CI adoption.

## Automated results

| Command | Result |
|---|---|
| `npm run check` | PASSED — 84 files / 656 tests |
| `npm run test:providers` | PASSED — 63 tests |
| `npm run test:ui` | PASSED — 3 instrumented UI tests |
| `npm run test:visual` | PASSED — same UI suite, screenshots captured |
| `npm run benchmark:codeflow` | PASSED — see performance report |
| `npm run report:codeflow` | 83 PASSED, 0 FAILED, 1 BLOCKED, 18 PENDING HUMAN REVIEW |

## Instrumented UI evidence

The ExTester suite opens the packaged extension, enters the real webview, selects
a Dart file and symbol through the project tree, starts a flow, switches to
Graph Mode, pins a function, opens Reading Mode, enters Focus Mode and returns.
Screenshots are stored under `docs/code-flow/evidence/2026-12-03/`.

## Coverage gaps and blockers

- E2E-07 manual cross-project binding is now automated at the host/API level
  and passes; the UI binding control is covered by component wiring, not a full
  ExTester multi-root scenario.
- E2E-06 full five-level/back-forward sequence is **PENDING HUMAN REVIEW**.
- Light and High Contrast screenshots, reduced-window screenshots, additional
  language flows and error-state screenshots are outstanding.
- Visual snapshot comparison is not implemented.
- Automated visual review is limited to the five Dark-theme screenshots that
  were inspected.
- Full provider/normalization/webview/render timing separation is partial; the
  benchmark covers engine/cache behavior.
- Human acceptance is **PENDING HUMAN REVIEW**.

## Final statement

**Implementation and automated validation completed for the covered scenarios. Full visual/human acceptance remains outstanding. Human acceptance pending.**

The feature is not declared fully complete while mandatory criteria remain
BLOCKED or PENDING HUMAN REVIEW.
