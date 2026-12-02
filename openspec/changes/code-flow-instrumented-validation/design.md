# Design

## Context

See `proposal.md` for motivation. The repository currently has:
- Vitest unit/component tests with fake providers.
- A `@vscode/test-cli` Extension Host suite that runs `out/test/**/*.test.js` against `src/test/fixtures/workspace` and uses Mocha TDD.
- A Dart integration suite that skips when `Dart-Code.dart-code` is absent.
- No UI automation, no screenshot pipeline, no performance harness and no QA matrix report.

The local `.vscode-test` download contains VS Code's built-in Dart grammar but not the Dart extension or SDK. Real-provider evidence is therefore currently absent.

## Goals / Non-Goals

**Goals:**

- Produce real-provider and real-UI evidence with explicit PASSED/FAILED/BLOCKED/PENDING classifications.
- Keep the evidence reproducible and isolated.
- Make the expectations independent of the engine.
- Capture visual and performance evidence without pretending it was reviewed or measured.

**Non-Goals:**

- Production feature changes beyond the smallest regression correction.
- A CI-only or cloud-dependent test path.
- A full performance profiling platform or long-term telemetry.
- Automatically approving visual snapshots.

## Decisions

### 1. Three harnesses with distinct responsibilities

- **Vitest** remains the fast unit/component layer. It is not accepted as real-provider evidence.
- **`@vscode/test-cli`** runs provider-level Extension Host tests: commands, adapter normalization, engine, router and source retrieval. It supports `installExtensions` and an isolated workspace.
- **`vscode-extension-tester` (ExTester)** runs UI tests against a real VS Code instance, including webviews. It is Apache-2.0, actively maintained, and its page-object API covers web views. Its dependency weight and ChromeDriver/Selenium requirements are recorded in the dependency evaluation.

The two Extension Host harnesses use separate configurations because provider tests are faster and more stable as Mocha suites, while UI tests need WebDriver and a display.

### 2. Isolated environment per suite

Provider suite: `.vscode-test.provider.mjs` (or an array in `.vscode-test.mjs`) with:

- `files: 'out/test/**/*.test.js'`
- dedicated `workspaceFolder`
- `installExtensions: ['Dart-Code.dart-code']`
- `version` pinned or recorded
- isolated `--user-data-dir`/`--extensions-dir` configured by the runner or a wrapper script
- `mocha.timeout` high enough for real provider readiness

UI suite: `extester.config.json` with a dedicated VS Code version, storage directory, extensions directory and ChromeDriver. `extest setup-and-run` installs the packaged extension and the Dart extension when required. On Linux without a display, run under Xvfb.

No test installs an extension into the developer's primary VS Code. The report records the VS Code and provider versions.

### 3. Readiness is observable, never a fixed sleep

Add a test helper `waitForProviderReady(document, symbol, timeoutMs)` that repeatedly executes a known `prepareCallHierarchy` request until it returns an item or the deadline expires. For Dart, the helper also waits for extension activation. For TypeScript/JavaScript, it waits for the built-in language features to answer. A timeout produces a diagnostic event dump and a FAILED/BLOCKED result with the provider versions.

This is stricter than a fixed delay and directly satisfies the “do not rely exclusively on fixed delays” rule.

### 4. Fixtures are small, local and independently specified

Layout:

```text
src/test/fixtures/
  workspace/
    dart-flow/                 # existing, extended
    ts-fastify/                # Fixture B
    react-ts/                  # Fixture C
    js-modules/                # Fixture D
    graph-complexity/          # Fixture E
  multi-root/
    flutter-app/               # Fixture F (can reuse dart-flow shape)
    react-app/
    fastify-app/
    code-flow-multi-root.code-workspace
```

Each fixture has `EXPECTED.md` (or `expected.json` with a human-readable companion) authored by hand. The document lists expected symbols, files, declarations, direct calls, implementation candidates, cycles, shared dependencies, source snippets and known provider limitations. Tests compare normalized results to the document; they never write engine output into it.

Fixtures avoid external packages by using local modules and minimal `tsconfig.json`/`jsconfig.json`. Where a real framework import is needed for realism, the fixture records the unresolved-import limitation rather than adding a dependency to the extension.

### 5. Provider evidence is collected through the public extension API

The provider suite activates the extension, obtains its `dispatch` API and sends real `codeflow/*` requests. It does not call the engine directly with fakes. It also executes the public commands to compare provider behavior where needed. Each scenario records request IDs, durations and result summaries from the diagnostics trace.

UI evidence is collected through ExTester page objects: open the iKanban panel, switch to Code Flow, interact with the project tree, symbols, tree/graph nodes, source actions, reading mode and focus mode. Add stable `data-testid` hooks where the accessible name is not stable; these hooks do not change visible behavior.

### 6. QA matrix is a maintained source document

`docs/code-flow/qa-matrix.md` maps:

- requirement or acceptance criterion ID,
- scenario ID (PE/SN/CE/SR/IR/PF/UX/E2E/AC),
- test case or manual check,
- environment,
- result,
- evidence path.

A small `scripts/code-flow-report.mjs` may aggregate JUnit/JSON output into the matrix, but manual classifications (BLOCKED, PENDING HUMAN REVIEW) are explicit inputs. The script never converts a missing test into PASSED and never approves screenshots.

### 7. Screenshots are artifacts with a review state

ExTester captures screenshots at named stages and on failure. The visual suite switches themes through workspace settings and captures Light, Dark and High Contrast, plus a reduced window. Artifacts live under `docs/code-flow/evidence/<run-id>/`.

The report has a review column. If the agent cannot inspect images, it records “generated, not reviewed” and leaves the visual acceptance criterion PENDING HUMAN REVIEW. Stable components may use automated image comparison, but baseline updates require human approval.

### 8. Performance harness measures stages separately

A benchmark suite (Extension Host and/or a Node script) uses synthetic graphs and the controlled projects. It records:

- provider request duration and count,
- normalization duration,
- engine update duration,
- webview communication duration,
- render duration reported by the webview,
- loaded node/edge counts,
- estimated cache size,
- Extension Host memory from `process.memoryUsage()`.

Webview memory is recorded only when measurable; otherwise the report states the limitation. The lifecycle scenario runs repeated open/select/expand/read/switch/close/reopen cycles. Results are stored as JSON/Markdown with the environment and are not hard-coded into the source.

### 9. Human acceptance is a separate, unscored deliverable

`docs/code-flow/manual-acceptance.md` describes a representative feature, the steps, the expected observations and the 1–5 form. The agent prepares the guide and records that the session is pending. It does not fill in scores, infer satisfaction or declare reduced cognitive load.

## Risks / Trade-offs

- **Dart extension installation requires marketplace access** → pin versions, cache the VSIX in the isolated directory when possible, and classify BLOCKED with the exact missing dependency when offline.
- **ExTester adds Selenium/ChromeDriver and an Apache-2.0 dependency** → record the evaluation; keep it in devDependencies only; verify it launches the pinned VS Code version and can enter the webview.
- **Webview automation is brittle** → use stable `data-testid` hooks, page objects and explicit waits; retain screenshots and traces on failure.
- **Screenshots may be large or contain fixture-only source** → store only controlled fixtures and document the content policy.
- **Performance measurements vary by machine** → record environment and treat results as observations, not guarantees.
- **UI tests are slow** → keep provider tests separate and run UI scenarios by tag; do not replace them with unit tests.
- **Multi-root workspace support in test runners** → use ExTester's workspace opening and a `.code-workspace` fixture; if a runner cannot open multi-root, record the limitation and use two windows/sessions rather than faking it.

## Migration Plan

New test scripts and documentation are additive. Existing `npm run test:unit` and `npm run test:integration` remain. Add `npm run test:providers`, `npm run test:ui`, `npm run test:visual`, `npm run benchmark:codeflow` and `npm run report:codeflow`. Existing fake-provider tests stay for fast feedback but are clearly labeled as not real-provider evidence.

## Open Questions

- Whether the selected ExTester version can automate every required webview control on the pinned VS Code version is verified by a spike before the full suite; if not, evaluate Playwright/CDP as the UI alternative rather than dropping UI coverage.
