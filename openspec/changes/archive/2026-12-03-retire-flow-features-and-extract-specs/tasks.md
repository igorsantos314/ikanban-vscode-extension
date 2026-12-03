# Tasks

## 1. Archive scaffold and inventory

- [x] 1.1 Create `flows-and-specs/` with `openspec/`, `flows/`, `docs/`, `samples/`, `README.md` and `MANIFEST.md`; verify the directory exists at the repository root and contains no runtime entry point.
- [x] 1.2 Inventory every Code Flow and Business Flow artifact in `openspec/specs`, `openspec/changes` and `openspec/changes/archive`; verify the inventory lists source path, destination path, status and whether it is moved or copied.
- [x] 1.3 Identify the earliest Code Flow specification (`2026-12-02-add-code-flow-explorer`) and the mixed-scope `2026-12-02-add-dart-sample-and-persist-active-area` change; verify both are represented in the inventory with a move/copy decision.
- [x] 1.4 Add `flows-and-specs/openspec/config.yaml` with the `spec-driven` schema and archive-specific context; verify OpenSpec discovers the archive root.
- [x] 1.5 Add `flows-and-specs/README.md` explaining that the directory is a historical/specification archive, not app runtime, and how to read the preserved history and flows.
- [x] 1.6 Add `flows-and-specs/MANIFEST.md` with source repository, extraction date, source app version `0.6.0`, target clean version `0.7.0`, included artifacts, statuses and known gaps.

## 2. Preserve specifications and changes

- [x] 2.1 Copy the current `openspec/specs/code-flow-dart-analysis`, `code-flow-engine` and `code-flow-ui` specs into `flows-and-specs/openspec/specs/`; verify each `spec.md` is byte-identical to its source.
- [x] 2.2 Preserve the completed Code Flow delta specs for capabilities that never became main specs (`code-flow-diagnostics`, `code-flow-language-providers`, `code-flow-project-explorer`, `code-flow-reading-workspace`) inside their change directories; verify the manifest indexes them and does not fabricate main specs.
- [x] 2.3 Copy a pre-retirement snapshot of `openspec/specs/vscode-integration/spec.md` into the archive as historical context; verify the app copy remains the one updated by this change.
- [x] 2.4 Move the five Code Flow changes (`code-flow-dart-foundation-hardening`, `code-flow-multilanguage-providers`, `code-flow-project-explorer`, `code-flow-reading-workspace`, `code-flow-instrumented-validation`) into `flows-and-specs/openspec/changes/`; verify task checkboxes and reports are unchanged.
- [x] 2.5 Move the five Business Flow changes (`business-flow-schema`, `business-flow-engine`, `business-flow-explorer-ui`, `business-flow-agent-skill`, `business-flow-instrumented-validation`) into the archive; verify they remain marked as planning and no task is converted to complete.
- [x] 2.6 Move `openspec/changes/archive/2026-12-02-add-code-flow-explorer` into `flows-and-specs/openspec/changes/archive/`; verify the original no longer remains in the active root.
- [x] 2.7 Copy `openspec/changes/archive/2026-12-02-add-dart-sample-and-persist-active-area` into the archive and keep the original in the active root because it also documents area persistence; verify the manifest records the duplication and reason.
- [x] 2.8 Verify every archived change retains its proposal, design, specs, tasks, reports and `.openspec.yaml` where present; record any missing file instead of silently omitting it.

## 3. Preserve flows, samples and evidence

- [x] 3.1 Create `flows-and-specs/flows/README.md` explaining that the examples are specification artifacts, not executable workflows, and that the Business Flow implementation was planned but never shipped.
- [x] 3.2 Add the `register-payment` example from the Business Flow specification as `flows/examples/register-payment/flow.yaml` plus the validation, persistence and error-handling subflows; verify relative references resolve inside the example.
- [x] 3.3 Add the `authenticate-user` example from the Business Flow specification with credential-validation and session-creation subflows; verify relative references resolve.
- [x] 3.4 Record in `MANIFEST.md` that Business Flow example validation is blocked because the canonical schema was planned but never generated; do not report the examples as schema-validated.
- [x] 3.5 Move `samples/dart_flow_demo/` into `flows-and-specs/samples/dart_flow_demo/`; verify its `README.md`, Dart files and `pubspec.yaml` are preserved and no absolute path is introduced.
- [x] 3.6 Move `docs/code-flow/` and `docs/code-flow-poc.md` into `flows-and-specs/docs/`; verify every report, QA matrix and screenshot is preserved and linked from the manifest.
- [x] 3.7 Verify the archive contains no absolute machine paths in flow YAML and no copied application source inside flow definitions.

## 4. Verify the archive before deletion

- [x] 4.1 Run an inventory check that every `MANIFEST.md` entry resolves to an existing archive file; verify a missing entry is reported as failed.
- [x] 4.2 Verify the archive's `openspec/` root is discoverable and the preserved main specs parse; record any historical change that cannot validate against the reduced archive instead of rewriting it.
- [x] 4.3 Verify no runtime source imports, requires, activates or packages `flows-and-specs/`; run a repository search and inspect the Vite/TypeScript inputs.
- [x] 4.4 Verify the archive contains the earliest Code Flow change, the five completed Code Flow changes, the pending instrumented-validation change, the five Business Flow changes and the flow examples.
- [x] 4.5 Do not start the removal tasks until tasks 4.1–4.4 pass or their limitations are explicitly recorded.

## 5. Remove the Code Flow webview surface

- [x] 5.1 Remove `src/webview/codeflow/` and all its components, state, tests and helpers; verify no remaining source imports the directory.
- [x] 5.2 Remove the Code Flow area from `src/webview/App.tsx` and the Code Flow entry from `src/webview/components/ProductNav.tsx`; verify the product navigation renders only Board and OpenSpec.
- [x] 5.3 Update `src/webview/areaPersistence.ts` and its tests so `ProductArea` is `'board' | 'openSpec'` and a stored `codeFlow` value falls back to `board`; verify the migration tests pass.
- [x] 5.4 Remove Code Flow styles and highlight.js token styles from `src/webview/styles.css`; verify Board and OpenSpec styles and theme tokens remain intact.
- [x] 5.5 Remove Code Flow imports and branches from `src/webview/api/boardClient.ts` and any remaining webview files; verify the webview type-checks.

## 6. Remove the Code Flow host and shared contract

- [x] 6.1 Remove `src/application/codeflow/` and `src/infrastructure/codeflow/`; verify no remaining source imports them.
- [x] 6.2 Remove `src/vscode/codeFlow*` modules and their tests; verify the host no longer constructs Code Flow routers, sessions, watchers, providers or registries.
- [x] 6.3 Remove Code Flow imports, commands, activation events and panel paths from `src/extension.ts`, `src/vscode/boardPanel.ts`, `src/vscode/session.ts` and `src/vscode/panelMessageRouter.ts`; verify the remaining Board/OpenSpec panel lifecycle compiles.
- [x] 6.4 Remove `src/shared/codeflow.ts`, `src/shared/codeflowDiagnostics.ts` and all `codeflow/*` schemas/types from `src/shared/protocol.ts`; verify protocol tests cover only Board, OpenSpec and `file/open`.
- [x] 6.5 Remove Code Flow-specific errors from `src/domain/errors.ts` when no remaining feature uses them; verify the remaining error tests pass.
- [x] 6.6 Update `src/vscode/webviewHtml.ts`, its tests and any area type so only Board and OpenSpec remain; verify no `codeFlow` area is accepted.

## 7. Remove Code Flow tests, fixtures, scripts and harnesses

- [x] 7.1 Remove `src/test/codeflow*.test.ts`, `src/test/helpers/codeflow.ts`, Code Flow fixtures and the Code Flow multi-root workspace; verify the remaining extension and OpenSpec tests still run.
- [x] 7.2 Remove `ui-test/`, `extester.config.json`, `tsconfig.ui.json`, `.mocharc.ui.js`, `out-ui/` and ExTester-only dependencies; verify no remaining script references them.
- [x] 7.3 Remove `scripts/codeflow-benchmark.cjs`, `scripts/codeflow-report.mjs` and Code Flow-only npm scripts (`test:providers`, `test:ui`, `test:visual`, `benchmark:codeflow`, `report:codeflow`, `build:ui-tests`); verify `package.json` has no dangling script.
- [x] 7.4 Remove the Dart extension installation and Code Flow workspace assumptions from `.vscode-test.mjs`; verify the remaining test-cli integration suite runs with the remaining fixtures.
- [x] 7.5 Remove `.extester/`, `.vscode-test/`, `out-ui/` and other local Code Flow caches if they are not needed by the remaining integration harness; verify `.gitignore` and the working tree stay clean.

## 8. Clean the manifest, dependencies and packaging

- [x] 8.1 Remove the Code Flow activation events, commands, editor context menu and `ikanban.codeFlow.*` configuration from `package.json`; verify the manifest contains only the seven remaining commands.
- [x] 8.2 Remove `@xyflow/react`, `@dagrejs/dagre`, `highlight.js`, `vscode-extension-tester` and any other dependency used only by Code Flow; update `package-lock.json` with npm and verify the build.
- [x] 8.3 Remove Code Flow entries from `.vscodeignore`/packaging configuration and add `flows-and-specs/` to the exclusions; verify the archive and retired assets are absent from the VSIX.
- [x] 8.4 Bump `package.json` version to `0.7.0`; verify the manifest, README and CHANGELOG agree.
- [x] 8.5 Verify the remaining activation events cover only the remaining commands and webview restoration; verify no retired command can activate the extension.

## 9. Clean the active OpenSpec root and update the remaining spec

- [x] 9.1 Remove `openspec/specs/code-flow-*` from the active root after the archive copy is verified; verify no `code-flow-*` capability remains.
- [x] 9.2 Remove the five Business Flow changes from `openspec/changes/` after the archive copy is verified; verify no `business-flow-*` change remains.
- [x] 9.3 Apply the `vscode-integration` delta: command registration, panel lifecycle, typed messaging and remembered-area requirements no longer include Code Flow; remove the five Code Flow requirements.
- [x] 9.4 Verify `openspec/specs/kanban-ui` already describes only Board and OpenSpec, and update it only if a real inconsistency remains.
- [x] 9.5 Run `openspec validate --all --strict` in the active root; verify only remaining capabilities validate and the retired changes are absent.

## 10. Update documentation, version and user-facing copy

- [x] 10.1 Remove Code Flow from `README.md` features, command table, architecture, dependencies, limits, diagnostics and active-area sections; add a short note that the feature was retired and its history lives in `flows-and-specs/`.
- [x] 10.2 Add a `0.7.0` entry to `CHANGELOG.md` describing the removal of Code Flow and the Business Flow plan, and pointing to the archive; keep prior entries as history.
- [x] 10.3 Update `AGENTS.md` and `resources/skills/ikanban/SKILL.md` only if they mention Code Flow; verify the board skill still describes only board/OpenSpec workflows.
- [x] 10.4 Remove Code Flow references from remaining docs, package keywords/descriptions and UI copy; verify a repository search finds no runtime-facing Code Flow mention.
- [x] 10.5 Verify the `flows-and-specs/` README explains that the archive is not shipped and how to inspect or restore the preserved work.

## 11. Verification

- [x] 11.1 Run `npm run check`; verify type checks, lint and unit tests pass with the retired code removed.
- [x] 11.2 Run the remaining integration test suite; verify Board, task storage, OpenSpec Explorer and agent skill behavior still pass.
- [x] 11.3 Run `npm run package`; inspect the VSIX for absence of `flows-and-specs/`, Code Flow commands, settings, assets and dependencies, and presence of the remaining board/OpenSpec assets.
- [x] 11.4 Run the archive inventory, runtime-reference and active-root checks again after removal; verify the archive is intact and the app is clean.
- [x] 11.5 Verify a stored legacy `codeFlow` area value opens Board, and that Board/OpenSpec navigation and persistence remain functional.
- [x] 11.6 Record actual results and leave any failed or blocked check visible; do not declare the retirement complete while a mandatory check is unresolved.
