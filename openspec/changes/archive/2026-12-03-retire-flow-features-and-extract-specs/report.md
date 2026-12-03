# Retirement Report

## Outcome

Code Flow Explorer and the planned Business Flow Explorer were retired from the
application. Their complete specification history, flow examples, reports,
evidence and Dart sample were preserved in `flows-and-specs/` before removal.

- Source app version: `0.6.0`
- Target app version: `0.7.0`
- Archive: `flows-and-specs/` (133 files)
- Active OpenSpec root: only the remaining Kanban, OpenSpec and VS Code
  capabilities

## Archive contents

- `flows-and-specs/openspec/specs/` — Code Flow main specs plus the
  pre-retirement `vscode-integration` snapshot
- `flows-and-specs/openspec/changes/` — five Code Flow changes, five Business
  Flow planning changes and the original archived Code Flow change
- `flows-and-specs/openspec/changes/archive/` — earliest Code Flow change, the
  mixed Dart-sample/area-persistence change and this retirement record
- `flows-and-specs/flows/examples/` — `register-payment` and
  `authenticate-user` YAML examples with subflows
- `flows-and-specs/docs/` — Code Flow reports, QA matrix, screenshots,
  proof-of-concept document and visual reference
- `flows-and-specs/samples/dart_flow_demo/` — Dart Code Flow sample

## Removed from the app

- Code Flow commands, activation events, editor context menu, `ikanban.codeFlow.*`
  settings and protocol `codeflow/*` messages
- Code Flow host modules: router, session, workspace registry, project service,
  watchers, language-provider APIs and adapters
- Code Flow webview area, components, state, styles and source highlighting
- Code Flow tests, fixtures, ExTester harness, benchmark/report scripts and
  Code Flow-only dependencies
- Code Flow documentation and sample from the app tree
- Business Flow planning changes from the active OpenSpec root

The product navigation and persisted area model now contain only `board` and
`openSpec`. A stored legacy `codeFlow` value falls back to `board`.

## Verification

| Check | Result |
|---|---|
| `npm run check` | passed — 59 test files, 450 tests, type checks and lint clean |
| `npm run test:integration` | passed — 29 Extension Host tests |
| `npm run package` | passed — `ikanban-0.7.0.vsix`, 1.34 MB |
| VSIX retired assets | absent — no archive, Code Flow, ExTester or Dart sample files |
| VSIX manifest | version `0.7.0`; seven remaining commands; no Code Flow menus or settings |
| Active OpenSpec root | `openspec validate --all --strict` — 16 passed, 0 failed |
| Archive main specs | `openspec validate --specs --strict` — 4 passed, 0 failed |
| Flow YAML syntax | passed — all archived examples parse as YAML |
| Legacy area value | passed — falls back to Board |
| Board/OpenSpec integration | passed — Extension Host suite covers board, OpenSpec and agent skill behavior |

## Known limitations

1. The Business Flow canonical JSON Schema was planned but never generated. The
   archived flow examples are not claimed to be schema-validated.
2. `code-flow-instrumented-validation` was retired with 43 of 52 tasks complete;
   it remains incomplete and is not acceptance evidence.
3. Some historical changes in the reduced archive depend on capabilities or
   project context that are not part of the archive. They are preserved as
   history and are not rewritten to validate.
4. The `vscode-integration` change delta is applied to app behavior now; the
   archived change should be archived through OpenSpec to merge that delta into
   the main specification.
