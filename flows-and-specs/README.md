# flows-and-specs

This directory preserves the specification history and flow assets for two
iKanban features that are no longer part of the app:

- **Code Flow Explorer** — implemented in iKanban up to version `0.6.0` and
  retired in `0.7.0`.
- **Business Flow Explorer** — specified in five planning changes but never
  implemented in the app.

It is an inert archive, not runtime code. It is not imported by the extension,
not activated by VS Code and not included in the packaged VSIX.

## What is here

```text
openspec/     Preserved Code Flow and Business Flow specifications and changes
flows/        Business Flow YAML specification examples
docs/         Code Flow reports, QA material and visual evidence
samples/      Dart Code Flow sample source
MANIFEST.md   Provenance, inventory, statuses and known gaps
```

## Reading the history

The `openspec/` subtree is its own OpenSpec root. From this directory you can
run:

```bash
openspec list
openspec list --specs
openspec show code-flow-engine
```

The archive also contains a copy of the `2026-12-03` retirement change, which
records the app version that removed these features and points to this archive.

The preserved changes keep their original task checkboxes. A completed change
stays completed; the pending Code Flow validation remains incomplete and is
recorded as retired, not passed. Business Flow changes remain planning records,
not implementation evidence.

Some change deltas refer to capabilities that never became main specs. They are
preserved inside their change directories. A reduced archive may not validate
every historical change as if it were still an active project; the manifest
records those limitations instead of rewriting history.

## Flow examples

`flows/examples/` contains the illustrative `register-payment` and
`authenticate-user` definitions from the Business Flow specification. They use
workspace-relative source references and include their subflows.

The Business Flow canonical JSON Schema was planned but never generated, so the
examples are **not** claimed to be schema-validated. That check is recorded as
blocked in `MANIFEST.md`.

## Restoring a feature

If a feature is ever reintroduced, start from the relevant change directory and
its specification, then review the preserved flows, reports and source sample.
Do not copy this archive wholesale into the runtime. Extract only the intended
specification and re-run the normal OpenSpec and implementation workflows.

## Provenance

- Source repository: `https://github.com/igorsantos314/ikanban-vscode-extension`
- Extracted from app version: `0.6.0`
- Target app version after retirement: `0.7.0`
- Extraction date: `2026-12-03`
