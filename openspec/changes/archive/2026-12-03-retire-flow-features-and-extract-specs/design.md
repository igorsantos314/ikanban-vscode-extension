# Design

## Context

See `proposal.md` for motivation and the two capability specs for behavior. Code Flow is implemented across the extension host, webview, protocol, tests, fixtures, documentation and package manifest. Business Flow exists only as five OpenSpec changes created during planning and has no runtime implementation. The active OpenSpec root also contains the original archived Code Flow change and a mixed archive entry that covers both the Dart sample and active-area persistence.

The retirement must preserve history before deleting it. The archive is therefore created and verified first; removal happens only after the archive inventory is complete.

## Goals / Non-Goals

**Goals:**

- Preserve the complete Code Flow and Business Flow specification history and flow assets in one self-contained directory.
- Remove Code Flow from the app without breaking Board, task storage, OpenSpec Explorer or the board agent skill.
- Leave a clean, buildable, packageable extension with no runtime references to the retired features.
- Make the removed behavior and the new version explicit to users and maintainers.

**Non-Goals:**

- Reimplementing Code Flow or Business Flow elsewhere.
- Rewriting historical specs, reports or task statuses to look cleaner.
- Keeping dead commands, settings, dependencies or tests for compatibility.
- Publishing the archive in the VSIX.
- Preserving the pending Code Flow validation as an active OpenSpec change in the app.

## Decisions

### 1. Archive first, prove it, then delete

The apply order is: inventory the source artifacts; copy/move them into `flows-and-specs/`; write the manifest; verify the archive; only then remove runtime code and active OpenSpec artifacts. A failed archive step stops the removal. This prevents irreversible loss if the removal task is interrupted.

Alternatives considered: deleting first and reconstructing from Git history (fragile and harder to review) and keeping everything in place indefinitely (does not satisfy the clean-app goal).

### 2. Archive layout

```text
flows-and-specs/
  README.md
  MANIFEST.md
  openspec/
    config.yaml
    specs/
      code-flow-dart-analysis/
      code-flow-engine/
      code-flow-ui/
      vscode-integration/        # pre-retirement copy, historical context
    changes/
      code-flow-dart-foundation-hardening/
      code-flow-multilanguage-providers/
      code-flow-project-explorer/
      code-flow-reading-workspace/
      code-flow-instrumented-validation/
      business-flow-schema/
      business-flow-engine/
      business-flow-explorer-ui/
      business-flow-agent-skill/
      business-flow-instrumented-validation/
      archive/
        2026-12-02-add-code-flow-explorer/
        2026-12-02-add-dart-sample-and-persist-active-area/
  flows/
    README.md
    examples/
      register-payment/
        flow.yaml
        subflows/validate-payment.yaml
        subflows/persist-payment.yaml
        subflows/handle-payment-error.yaml
      authenticate-user/
        flow.yaml
        subflows/validate-credentials.yaml
        subflows/create-session.yaml
  docs/
    code-flow/                  # reports, QA matrix, visual report, evidence
    code-flow-poc.md
  samples/
    dart_flow_demo/             # source sample referenced by Code Flow docs
```

The `openspec/specs` content includes the current main specs plus a pre-retirement copy of `vscode-integration`. Capabilities that only existed as change deltas (for example `code-flow-diagnostics`, `code-flow-language-providers`, `code-flow-project-explorer` and `code-flow-reading-workspace`) remain inside their change directories; the archive SHALL NOT fabricate main specs for them. Business Flow never produced main specs; its five change directories are the preserved record. `flows/` contains specification examples, not executable workflows.

Alternatives considered: a flat `docs/flows` folder (loses the OpenSpec structure) and copying the entire repository `openspec/` (includes unrelated board/OpenSpec history the user did not ask to archive).

### 3. Move pure Code Flow artifacts; copy mixed-scope history

Pure Code Flow specs, changes and archived changes are moved from the active root to the archive. The archived `2026-12-02-add-dart-sample-and-persist-active-area` change is copied, not moved, because it also documents active-area persistence that remains in the app; the original stays in `openspec/changes/archive`. The pre-retirement `vscode-integration` spec is copied for historical context, while the app's spec is updated by this change. The manifest records these mixed-scope decisions.

Alternatives considered: moving the mixed archive (loses the remaining app history), deleting it (falsifies history), and copying everything (duplicates unrelated history).

### 4. Business Flow is preserved as planned, not as implemented

The five Business Flow changes are moved into the archive with their original task checkboxes and no report claiming implementation. The `flows/` examples are clearly marked as specification examples. Because the canonical Business Flow JSON Schema was planned but never generated, the manifest records flow validation as `blocked: schema not implemented`; it does not invent a passing validation. This is the honest classification.

Alternatives considered: deleting the Business Flow planning (loses the requested history) and generating a schema now (would misrepresent the feature as implemented).

### 5. Remove Code Flow in dependency order

Removal order:

1. Webview product surface: `App`, `ProductNav`, `areaPersistence`, Code Flow components and styles.
2. Host surface: `extension`, `boardPanel`, `session`, `panelMessageRouter`, routers, watchers, providers, services.
3. Shared contract: protocol schemas, Code Flow DTOs, diagnostics and Code Flow-specific errors.
4. Tests, fixtures, helpers and scripts.
5. Package manifest: commands, activation events, menus, configuration, scripts and dependencies.
6. Documentation and samples.
7. Version and changelog.
8. Build, test and package verification.

This order keeps each intermediate compile step diagnosable and prevents removing a dependency before its last import is gone.

Alternatives considered: a single bulk delete (hard to separate intentional removal from accidental breakage) and leaving dead commands/registrations (violates the clean-app goal).

### 6. Area persistence migrates legacy values safely

`ProductArea` becomes `'board' | 'openSpec'`. The storage parser treats `codeFlow` as invalid and returns `board` (or the last valid area). The product navigation has two entries. Tests cover a stored `codeFlow` value, a stored `openSpec` value and no stored value. This avoids a crash or a blank area for users upgrading from 0.6.0.

Alternatives considered: keeping `codeFlow` in the union with a dead view (leaves a broken area) and clearing all storage on upgrade (unnecessary data loss).

### 7. Protocol and settings are removed, not deprecated

The `codeflow/*` request schemas, Code Flow push messages, `ikanban.codeFlow.*` settings and editor menu contributions are removed. A webview or external caller sending a retired message receives the generic unknown-message error. No compatibility shim is kept because the feature is intentionally retired.

Alternatives considered: keeping hidden commands (confusing and still ships dependencies) and returning a custom "removed" response (extra dead surface).

### 8. Dependency cleanup is evidence-driven

Remove `@xyflow/react`, `@dagrejs/dagre` and `highlight.js` only after confirming no remaining source imports them. Remove `vscode-extension-tester`, ExTester configs, `ui-test`, `out-ui`, `tsconfig.ui.json` and `.mocharc.ui.js` because they exist only for Code Flow UI tests. Keep `@vscode/test-cli` and `.vscode-test.mjs` if the remaining extension/OpenSpec tests still use them; remove the Dart extension install from that config. Update `package-lock.json` through npm, not by hand.

Alternatives considered: leaving unused dependencies (larger VSIX and audit surface) and removing `@vscode/test-cli` without checking remaining tests (breaks integration coverage).

### 9. Archive is excluded from packaging and never imported

Add `flows-and-specs/` to `.vscodeignore`. Do not add it to `tsconfig` include paths or Vite inputs. The archive has its own OpenSpec config and README. A source search verifies no runtime import or activation event references it.

Alternatives considered: packaging the archive (unnecessary size and confusing product surface) and putting it under `docs/` (the user explicitly asked for a root folder).

### 10. Version is 0.7.0 and the removal is explicit

The target version is `0.7.0`. Under pre-1.0 SemVer this is a breaking release because public commands, settings, menu entries and the Code Flow area are removed. The changelog keeps prior feature entries as history and adds a 0.7.0 removal entry. README features and command tables remove Code Flow and point to `flows-and-specs/` for the archived material.

Alternatives considered: `1.0.0` (implies a stability milestone the project has not declared) and no version bump (users cannot identify the removal release).

### 11. Verification proves both sides

The change verifies:

- the archive inventory resolves every manifest entry;
- the archive is not imported or packaged;
- no `code-flow`/`business-flow` capability or change remains in the active root;
- no `codeflow`/`Code Flow` runtime reference remains in `src`, `package.json`, `README.md` or active docs, except historical mentions explicitly kept in the changelog;
- `npm run check`, the remaining integration tests, `npm run package` and `openspec validate --all --strict` pass;
- the packaged VSIX installs and Board/OpenSpec still work.

A failure stays visible; no blocked check is converted to passed.

Alternatives considered: checking only `npm run check` (does not prove packaging) and checking only the archive (does not prove the app is clean).

## Risks / Trade-offs

- **Irreversible deletion before archive verification** → enforce archive-first ordering and stop on inventory failure.
- **Mixed-scope archived change** → copy rather than move and document the duplication in the manifest.
- **Hidden Code Flow imports** → run a repository-wide search, TypeScript build and lint after each removal phase.
- **Legacy `codeFlow` area value** → normalize it to `board` and test the migration.
- **Unused dependencies remain** → remove imports first and let the build/lint prove they are gone; update the lockfile with npm.
- **OpenSpec archive changes do not validate against the reduced archive** → document them as historical, do not rewrite task status or specs.
- **Business Flow examples have no shipped schema** → record validation as blocked, not passed.
- **README/changelog inconsistency** → update both in the same task and verify command tables against `package.json`.

## Migration Plan

1. Create and verify the archive.
2. Move retired OpenSpec artifacts out of the active root.
3. Remove the runtime, protocol, tests and dependencies.
4. Update the remaining `vscode-integration` spec and area persistence.
5. Bump to `0.7.0`, update README/CHANGELOG.
6. Run the full verification and package the clean extension.

Rollback is possible before the archive is moved, because the work is additive. After removal, the archive and Git history are the recovery source; do not delete the archive.

## Open Questions

None. The target version, archive scope, mixed-change handling and removal order are fixed. If the developer prefers a different target version, it can be changed without altering the archive or removal scope.
