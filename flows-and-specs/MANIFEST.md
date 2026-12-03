# Archive Manifest

## Provenance

| Field | Value |
|---|---|
| Source repository | `https://github.com/igorsantos314/ikanban-vscode-extension` |
| Extraction date | `2026-12-03` |
| Source app version | `0.6.0` |
| Target app version after retirement | `0.7.0` |
| Archive root | `flows-and-specs/` |
| Runtime status | Inert. Not imported, activated or packaged. |

## Preserved main specifications

| Source | Destination | Status | Mode |
|---|---|---|---|
| `openspec/specs/code-flow-dart-analysis` | `flows-and-specs/openspec/specs/code-flow-dart-analysis` | historical complete | copied |
| `openspec/specs/code-flow-engine` | `flows-and-specs/openspec/specs/code-flow-engine` | historical complete | copied |
| `openspec/specs/code-flow-ui` | `flows-and-specs/openspec/specs/code-flow-ui` | historical complete | copied |
| `openspec/specs/vscode-integration` | `flows-and-specs/openspec/specs/vscode-integration` | pre-retirement snapshot | copied |

Capabilities that existed only as change deltas remain inside their change
directories and are not fabricated as main specs:

- `code-flow-diagnostics` — `openspec/changes/code-flow-dart-foundation-hardening`
- `code-flow-language-providers` — `openspec/changes/code-flow-multilanguage-providers`
- `code-flow-project-explorer` — `openspec/changes/code-flow-project-explorer`
- `code-flow-reading-workspace` — `openspec/changes/code-flow-reading-workspace`

## Preserved changes

Every listed change was moved from `openspec/changes/<change-name>` to
`flows-and-specs/openspec/changes/<change-name>`.

| Change | Status | Tasks | Mode | Notes |
|---|---|---:|---|---|
| `code-flow-dart-foundation-hardening` | complete | 34/34 | moved | report preserved |
| `code-flow-multilanguage-providers` | complete | 30/30 | moved | report preserved |
| `code-flow-project-explorer` | complete | 31/31 | moved | report preserved |
| `code-flow-reading-workspace` | complete | 36/36 | moved | report preserved |
| `code-flow-instrumented-validation` | retired / in progress | 43/52 | moved | never marked complete or passed |
| `business-flow-schema` | planned | 0/49 | moved | never implemented in the app |
| `business-flow-engine` | planned | 0/40 | moved | never implemented in the app |
| `business-flow-explorer-ui` | planned | 0/40 | moved | never implemented in the app |
| `business-flow-agent-skill` | planned | 0/31 | moved | never implemented in the app |
| `business-flow-instrumented-validation` | planned | 0/56 | moved | never implemented in the app |

## Preserved archived changes

`2026-12-02-add-code-flow-explorer` was moved from
`openspec/changes/archive/2026-12-02-add-code-flow-explorer` to
`flows-and-specs/openspec/changes/archive/2026-12-02-add-code-flow-explorer`.
`2026-12-02-add-dart-sample-and-persist-active-area` was copied to the archive;
its original remains in the app archive.

| Change | Status | Tasks | Mode | Notes |
|---|---|---:|---|---|
| `2026-12-02-add-code-flow-explorer` | complete | 50/50 | moved | original Code Flow specification |
| `2026-12-02-add-dart-sample-and-persist-active-area` | complete | 18/18 | copied | mixed scope: Code Flow sample plus active-area persistence that remains in the app; original remains in the app archive |
| `2026-12-03-retire-flow-features-and-extract-specs` | complete | 63/63 | copied | retirement record; also remains in the app archive |

## Flow assets

| Asset | Status | Validation |
|---|---|---|
| `flows/examples/register-payment/flow.yaml` and subflows | specification example | blocked: canonical schema never generated |
| `flows/examples/authenticate-user/flow.yaml` and subflows | specification example | blocked: canonical schema never generated |
| `samples/dart_flow_demo/` | Code Flow sample source | preserved as source, not executed |

The flow examples use workspace-relative paths. They are illustrative
specification artifacts, not executable workflows.

## Documentation and evidence

- `docs/code-flow-poc.md`
- `docs/code-flow/technical-summary.md`
- `docs/code-flow/test-report.md`
- `docs/code-flow/visual-report.md`
- `docs/code-flow/performance-report.md`
- `docs/code-flow/qa-matrix.md`
- `docs/code-flow/manual-acceptance.md`
- `docs/code-flow/code-walkthrough.md`
- `docs/code-flow/final-classification.md`
- `docs/code-flow/evidence/2026-12-03/`
- `docs/diagram_inpiration.svg` — the Business Flow Explorer visual reference

## Known gaps

1. **Business Flow schema not generated.** The five Business Flow changes describe
   a canonical schema, but implementation never started. The flow examples are
   therefore not schema-validated; the result is `blocked`, not `passed`.
2. **Pending Code Flow validation retired incomplete.** The change has 43 of 52
   tasks complete. It is preserved as retired/in progress and is not acceptance
   evidence for the retired feature.
3. **Reduced archive validation.** Some historical changes depend on capabilities
   or project context that are not part of this reduced archive. They are kept as
   history and are not rewritten to pass.
4. **Mixed-scope archived change.** `2026-12-02-add-dart-sample-and-persist-active-area`
   is copied because it also documents area persistence that remains in the app.

## Archive verification

| Check | Result | Evidence |
|---|---|---|
| Inventory paths resolve | passed | all listed paths exist |
| Archive OpenSpec root discoverable | passed | `openspec context --json` and `openspec list --json` from `flows-and-specs/` |
| Preserved main specs parse | passed | `openspec validate --specs --strict` — 4 passed, 0 failed |
| No runtime import or package include | passed | repository search found no `flows-and-specs` reference in `src`, `package.json`, Vite or TypeScript inputs |
| Earliest and latest Code Flow history present | passed | inventory includes the original archived change, five changes and the pending validation |
| Five Business Flow changes present | passed | inventory includes all five planning changes |
| Flow examples and sample present | passed | `flows/examples/` has both examples and subflows; sample moved |
| Flow schema validation | blocked | canonical Business Flow schema was never generated |
| Historical change validation in reduced archive | not run as acceptance | some changes depend on capabilities outside this archive; preserved as history |

## App retirement verification

| Check | Result | Evidence |
|---|---|---|
| `npm run check` | passed | 59 test files, 450 tests; type checks and lint clean |
| `npm run test:integration` | passed | 29 Extension Host tests |
| `npm run package` | passed | `ikanban-0.7.0.vsix`, 1.34 MB |
| VSIX retired assets | passed | no `flows-and-specs`, `code-flow`, `codeflow`, ExTester or Dart sample files |
| VSIX manifest | passed | version `0.7.0`; seven remaining commands; no Code Flow menu or settings |
| Active OpenSpec root | passed | `openspec validate --all --strict` — 16 passed, 0 failed |
| Legacy `codeFlow` area | passed | area persistence test falls back to Board |
| Board/OpenSpec integration | passed | Extension Host suite covers board, OpenSpec and agent skill behavior |
