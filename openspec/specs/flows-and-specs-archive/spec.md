# flows-and-specs-archive Specification

## Purpose

Defines `flows-and-specs/`, a repository-level archive that preserves the complete Code Flow and Business Flow specification history and flow assets after those features are retired from the app, without becoming runtime code.

## Requirements

### Requirement: Archive location and non-runtime boundary

The repository SHALL contain a self-contained archive at `flows-and-specs/`. It SHALL NOT be imported by extension source, activated by VS Code, executed by a build step at runtime or included in the packaged VSIX. It SHALL remain tracked in Git as inert documentation and flow data.

#### Scenario: Archive is present in the repository

- **WHEN** a developer inspects the repository root
- **THEN** `flows-and-specs/` is present with its own README and inventory

#### Scenario: Archive is not runtime code

- **WHEN** the extension builds or activates
- **THEN** it does not import, require or execute any file from `flows-and-specs/`

#### Scenario: Archive is excluded from packaging

- **WHEN** the VSIX file list is inspected
- **THEN** `flows-and-specs/` is absent

### Requirement: Complete Code Flow and Business Flow history

The archive SHALL include the complete specification history for Code Flow and Business Flow, from the earliest archived Code Flow change through the five Code Flow changes and the five Business Flow changes created before retirement. It SHALL include the relevant archived changes, active and completed changes, delta specs, reports and task lists. Historical status SHALL be preserved exactly.

#### Scenario: Earliest specification is present

- **WHEN** the archive history is inspected
- **THEN** the original Code Flow Explorer change is present with its proposal, design, specs and tasks

#### Scenario: Completed and pending changes are preserved

- **WHEN** the archive changes are listed
- **THEN** completed Code Flow changes, the pending instrumented-validation change and the Business Flow planning changes are present

#### Scenario: Incomplete work is not relabeled

- **WHEN** the pending or unapplied changes are inspected
- **THEN** their unchecked tasks and non-complete status remain unchanged

#### Scenario: Business Flow is preserved as planning

- **WHEN** the Business Flow archive is inspected
- **THEN** its five changes and specifications are present and explicitly marked as planned, not implemented in the app

### Requirement: Archive layout and inventory

The archive SHALL contain an `openspec/` subtree for the preserved specifications and changes, a `flows/` subtree for flow definitions and sample inputs, a `docs/` subtree for Code Flow reports and visual evidence, and a `samples/` subtree for the Dart Code Flow sample. It SHALL include `README.md` and `MANIFEST.md`.

#### Scenario: OpenSpec subtree

- **WHEN** the archive is opened
- **THEN** `openspec/specs`, `openspec/changes` and the preserved archive changes are discoverable

#### Scenario: Flow subtree

- **WHEN** a developer looks for flow definitions
- **THEN** `flows/` contains the canonical Business Flow examples and a README explaining their status

#### Scenario: Evidence and sample subtree

- **WHEN** the historical evidence is inspected
- **THEN** Code Flow reports, screenshots and the Dart sample are present in the documented locations

#### Scenario: Manifest inventory

- **WHEN** `MANIFEST.md` is read
- **THEN** it lists the included changes, specs, flows, documents, evidence, source app version, target clean version and known gaps

### Requirement: Preserved status and provenance

`MANIFEST.md` SHALL record the extraction date, the source repository, the app version at extraction, the target version after removal, and the status of every preserved change. It SHALL distinguish `complete`, `in progress`, `planned`, `retired` and `blocked` without converting any of them to complete.

#### Scenario: Pending Code Flow validation

- **WHEN** the manifest describes `code-flow-instrumented-validation`
- **THEN** it records the actual completed and remaining task counts and classifies it as retired while incomplete

#### Scenario: Business Flow planning

- **WHEN** the manifest describes a Business Flow change
- **THEN** it records that the change was planned but never implemented in the app

#### Scenario: Complete changes

- **WHEN** the manifest describes a completed Code Flow change
- **THEN** it preserves the completed task count and links to its report

### Requirement: Flow assets and schema consistency

The `flows/` subtree SHALL contain the canonical Business Flow YAML examples used by the specification, organized by flow and subflow, and SHALL NOT contain absolute machine paths or copied application source. Where the canonical Business Flow schema is preserved, every example SHALL validate against it or the manifest SHALL record the reason validation is blocked.

#### Scenario: Root and subflow examples

- **WHEN** the `register-payment` example is inspected
- **THEN** it contains a root `flow.yaml` and its referenced subflow files under `subflows/`

#### Scenario: Portable references

- **WHEN** an archived flow source reference is inspected
- **THEN** it uses a workspace-relative path and no absolute machine path

#### Scenario: Validation result

- **WHEN** a flow example is checked
- **THEN** the result is recorded as passed, failed or blocked; a blocked check is not reported as passed

### Requirement: Standalone archive usage

The archive SHALL include a README explaining its purpose, how to read the preserved OpenSpec history, how to inspect or validate flows, and how to restore a feature if it is ever reintroduced. The `openspec/` subtree SHALL include a configuration that allows OpenSpec commands to run inside the archive where the preserved artifacts are structurally valid. Historical changes that cannot validate against the reduced archive SHALL be documented as historical rather than silently altered.

#### Scenario: Read the archive

- **WHEN** a developer opens `flows-and-specs/README.md`
- **THEN** they understand that it is a historical archive, not part of the app

#### Scenario: Run OpenSpec in the archive

- **WHEN** the developer runs OpenSpec from `flows-and-specs/`
- **THEN** the archive root and its preserved artifacts are discovered

#### Scenario: Historical change cannot validate

- **WHEN** a preserved change depends on a capability not included in the reduced archive
- **THEN** the README or manifest explains the limitation and does not rewrite the change to hide it

#### Scenario: Restore guidance

- **WHEN** a developer wants to reintroduce a feature
- **THEN** the README identifies the relevant specs, changes, flows and source assets to review

### Requirement: Active-root cleanup without loss

After extraction, the app's active `openspec/` root SHALL no longer contain Code Flow or Business Flow specs or changes. The archive SHALL be the single preserved location for that history. Remaining board, task, OpenSpec and VS Code capabilities SHALL stay in the active root.

#### Scenario: Code Flow removed from active root

- **WHEN** `openspec/specs` and `openspec/changes` are listed after the change
- **THEN** no `code-flow-*` capability or change remains in the active root

#### Scenario: Business Flow removed from active root

- **WHEN** the active changes are listed
- **THEN** no `business-flow-*` change remains in the active root

#### Scenario: Remaining capabilities preserved

- **WHEN** the active specs are listed
- **THEN** the board, task, OpenSpec and remaining VS Code capabilities are still present

### Requirement: Archive verification

The change SHALL verify that the archive contains every required file, that no app source imports the archive, that no archive file is packaged, that the active root has no retired capability, and that the remaining app builds and tests. Verification SHALL record actual results and SHALL NOT mark a missing or blocked artifact as passed.

#### Scenario: Inventory check

- **WHEN** the archive verification runs
- **THEN** every manifest entry resolves to an existing file or is explicitly marked missing with a reason

#### Scenario: Runtime reference check

- **WHEN** the source tree is searched for `flows-and-specs`
- **THEN** no runtime import, activation event or packaging include is found

#### Scenario: Active-root check

- **WHEN** the active OpenSpec root is validated
- **THEN** only the remaining capabilities are present and the change validates

#### Scenario: App verification

- **WHEN** the remaining app is built, tested and packaged
- **THEN** the results are recorded and any failure remains visible
