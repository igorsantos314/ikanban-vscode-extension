# Code Flow — Dart Foundation Hardening Report

Date: 2026-12-03

This report is the evidence record for the change
`code-flow-dart-foundation-hardening`. It records observed behavior, not
assumptions. A skipped or blocked scenario is not reported as passed.

## Environment

| Item | Value |
|---|---|
| Node.js | v24.19.0 |
| npm | 12.0.2 |
| VS Code CLI | 1.147.0 (`8a14f0cc1b08d531eb83255ea3764ae22aa932b5`, x64) |
| Extension Host used by tests | VS Code 1.149.0 (download resolution; reported by the running extension host) |
| Dart SDK | 3.13.2 stable |
| Flutter | 3.47.2 stable |
| Dart extension in isolated test directory | `dart-code.dart-code-3.148.0` |
| Dart extension in primary VS Code | `dart-code.dart-code@3.148.0` (not used for isolated tests) |
| Isolated extensions directory | `.vscode-test/extensions` |
| Isolated user data | `.vscode-test/user-data` |

The test configuration installs `Dart-Code.dart-code` into the isolated
extensions directory through `@vscode/test-cli` `installExtensions`. It does
not install the extension into the developer's primary VS Code environment.

## Baseline before corrections

Command:

```bash
npm run test:unit
```

Result: 75 test files and 561 tests passed. These tests use fake providers and
components; they are not real-provider evidence.

Command:

```bash
npm run test:integration
```

Baseline result before adding `installExtensions`: 31 passing, 4 pending. The
four Dart scenarios skipped because `.vscode-test/extensions` contained only an
empty `extensions.json` and the downloaded VS Code contained only its built-in
Dart grammar, not `Dart-Code.dart-code`.

After configuring the isolated Dart extension, the same suite produced:

```text
[CodeFlow] VS Code 1.149.0; Dart extension 3.148.0; Dart available=true
Code Flow Explorer Dart integration
  ✔ starts a flow, expands direct calls and reads complete source
  ✔ resolves the caller from a call site and from inside the body
  ✔ ships the standalone Dart sample
  ✔ finds candidate implementations for an interface
  ✔ marks recursive calls as circular
  ✔ matches the hand-authored Dart fixture expectations with real providers
  ✔ expands a real implementation candidate through a prepared provider handle
38 passing
```

This confirms the real Dart provider path is available and the previous
pending state was an environment/configuration limitation, not proof of
provider behavior. The implementation-candidate test is the key regression:
it binds a real `PaymentRepositoryImpl.register` candidate, expands it and
observes `insertPayment` and `updateBalance`, proving the native-handle
preparation path works with the real Dart provider.

## Reproduced and corrected defects

| Defect | Reproduction/regression coverage | Correction |
|---|---|---|
| Implementation candidates were expanded through a synthesized `CallHierarchyItem` | Adapter tests with a fake API and real Dart implementation expansion test | Preserve the native item and call `prepareCallHierarchy` at the candidate location; unresolved candidates become `locationOnly` or an explicit unresolved state |
| Candidate metadata came from the file name or a detail string | Adapter tests for resolved, document-symbol and location-only candidates | Resolve against call hierarchy first, then document symbols; keep location-only candidates explicit |
| Symbol identity used URI + kind + start line + qualified name | Engine tests for same-line declarations, same names in different owners and same path in different workspaces | Identity includes workspace ID, URI, kind, full selection range and qualified name |
| Re-expanding a stale node merged old and new children | Engine stale-replacement and shared-descendant tests | Stale expansion removes direct child occurrences and releases only unreferenced data |
| Discarding the selected branch left selection pointing at a removed occurrence | Engine selection-repair test | Select the nearest retained parent or the root |
| Limits were applied after insertion and then repaired | Edge and occurrence budget tests | Preflight node, edge and occurrence budgets before insertion; no dangling references |
| Tree siblings were ordered by generated occurrence IDs | Reducer order test | Occurrences carry a provider-order value and siblings sort deterministically |
| Graph projected node identities, always reported `circular: false`, and showed unbound candidates | Graph projection tests for cycles, manual bindings, unbound candidates and filtered root | Graph projects occurrences, marks cycles, excludes unbound candidates and keeps the root visible |
| Graph positions reset on view switches | Graph position-preservation test | Positions are stored per session at the explorer level |
| Source ranges could be stale or call-site ranges | Source tests for version changes, call-site nodes, requested/resolved ranges | Source revalidation checks document version and declaration containment, then re-resolves from document symbols |
| No trace from webview request to provider response/render | Host-chain trace test and diagnostics tests | Bounded structured events and `codeflow/renderCompleted` correlation |
| Diagnostics filled no local surface | `ikanban.showCodeFlowDiagnostics` command and output-channel report | Report includes session, nodes, edges, occurrences, requests, caches and latest error |
| Hidden calls looked like an empty provider result | FlowDetails and tree hidden-state tests | Hidden-by-filter state is distinguishable from no provider result |

## Commands and results

| Command | Purpose | Result |
|---|---|---|
| `npm run check:types` | TypeScript project and webview type checks | Passed |
| `npm run test:unit` | Unit, integration and React component tests | 76 files, 592 tests passed |
| `npm run test:integration` | Real Extension Host and Dart provider tests | 38 passing, including 7 Dart scenarios |
| `npm run lint` | ESLint | Passed |

## Provider limitations

- The real Dart provider result can include SDK/framework calls that are not
  part of the fixture expectations; assertions check expected workspace calls
  and do not claim the list is exhaustive.
- Implementation candidates are provider candidates, not proof of the runtime
  binding.
- `AccountRepositoryImpl.register` is included only when the Dart provider
  reports it as an implementation.
- Call-site ranges are provider-defined. Tests check containment and do not
  claim character-exact stability across provider versions.
- Visual review of the graph, tree and source reader is not yet possible
  without the instrumented UI harness; it remains pending and is not reported
  as passed.

## Status

Automated Dart foundation validation is complete: type checks, lint, 592 unit
and component tests and 38 real Extension Host tests passed, including the
real provider fixture, implementation-candidate expansion and recursion.
Human acceptance and visual evidence are outside this change and remain
pending; no screenshots were generated or reviewed here.
