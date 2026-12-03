# Proposal

## Why

The product is being refocused on the Kanban and OpenSpec surfaces. Code Flow Explorer is being retired, and the planned Business Flow Explorer will not be shipped in this app. The work produced so far is still valuable as a specification and flow archive, so it must be preserved outside the runtime before the feature code and planning artifacts are removed.

This change extracts the complete Code Flow and Business Flow specification history, flow assets and evidence into a self-contained `flows-and-specs/` directory at the repository root, then removes both features from the app. It leaves the Kanban board, OpenSpec Explorer, agent skill and remaining VS Code integration working.

## What Changes

- Create `flows-and-specs/` at the repository root as a self-contained historical and specification archive. It SHALL NOT be imported by the extension, activated at runtime or included in the VSIX.
- Include the complete Code Flow and Business Flow specification history: the earliest archived Code Flow change, the archived Dart sample change, the five completed Code Flow changes, the pending `code-flow-instrumented-validation` change, and the five Business Flow changes. Preserve task checkboxes, reports, delta specs and status exactly as they are; do not mark incomplete or pending work as complete.
- Include the flow assets and evidence: canonical Business Flow YAML examples, the Dart Code Flow sample, Code Flow reports, QA matrices, screenshots and manual acceptance material. Add a manifest with source app version, target clean version, inventory, statuses and known gaps.
- Move the Code Flow and Business Flow specs and changes out of the active `openspec/` root. Keep the remaining board, task, OpenSpec and VS Code capabilities in the app's OpenSpec root.
- Remove Code Flow from the app: commands, activation events, editor context menu, settings, panel area, protocol types, host routers/session/watchers/providers, webview components, styles, errors, tests, fixtures, docs, scripts, test harnesses and dependencies used only by the feature.
- Remove the Business Flow planning artifacts from the active app root; the feature was never implemented in the app, so no runtime removal is required.
- Update the `vscode-integration` specification to remove Code Flow commands, panel-area behavior, messaging, editor entry points, host authority, watcher behavior, security requirements and lifecycle requirements. The remaining product areas are `Board` and `OpenSpec`.
- Update area persistence and product navigation to support only `board` and `openSpec`. Do not restore a removed `codeFlow` value from local storage; fall back to `board` or the last valid area.
- Remove Code Flow-specific dependencies (`@xyflow/react`, `@dagrejs/dagre`, `highlight.js`) and Code Flow-only test/benchmark/report scripts when no remaining feature uses them.
- Update `README.md`, `CHANGELOG.md`, package metadata and documentation to describe a version without Code Flow or Business Flow. The target version is `0.7.0`, a pre-1.0 breaking removal.
- Exclude `flows-and-specs/` from packaging and from the app's runtime source, while keeping it tracked in Git and usable as a standalone specification archive.
- Verify that the remaining app builds, type-checks, lints, tests and packages; that Board and OpenSpec still work; that no Code Flow/Business Flow runtime references remain; and that the archive contains every required artifact and flow example.

## Capabilities

### New Capabilities

- `flows-and-specs-archive`: repository-level archive layout, provenance, completeness, preserved statuses, flow assets, standalone usage and non-runtime guarantees.

### Modified Capabilities

- `vscode-integration`: remove Code Flow commands, panel area, messaging, editor entry points, host authority, watchers, security and lifecycle requirements; keep Board and OpenSpec only.

### Removed Capabilities

The app no longer ships `code-flow-dart-analysis`, `code-flow-engine`, `code-flow-ui`, `code-flow-language-providers`, `code-flow-project-explorer`, `code-flow-reading-workspace`, `code-flow-diagnostics`, `code-flow-instrumented-validation` or any Business Flow capability. Their specifications and history move to `flows-and-specs/`; they are not deleted from the historical record.

## Impact

- **Repository layout**: new `flows-and-specs/` archive; removal of Code Flow/Business Flow specs and changes from the active `openspec/` root.
- **Extension runtime**: removal of Code Flow commands, panel area, router, session, providers, watchers, protocol schemas, diagnostics and webview area.
- **Webview**: product navigation and area persistence reduced to Board and OpenSpec; removal of Code Flow components, graph/tree/source styles and state.
- **Dependencies and packaging**: remove Code Flow-only dependencies and scripts; verify the remaining bundle and VSIX; exclude the archive from the VSIX.
- **Tests and fixtures**: remove Code Flow-specific unit, integration, ExTester, benchmark, report and fixture assets; keep Board/OpenSpec tests and any shared harness used by them.
- **Documentation**: move Code Flow docs/evidence to the archive; update README, CHANGELOG, version and remaining docs.
- **Compatibility**: breaking removal of public commands, settings, editor menu entries and the Code Flow product area. Board, task storage, OpenSpec Explorer, agent skill installation and existing persistence remain compatible.
- **Security**: removing the Code Flow filesystem/provider surface reduces the extension's attack surface; the archive is inert data and is never executed.
