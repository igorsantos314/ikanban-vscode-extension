# openspec-review Specification

## Purpose
Adds local human-review state for OpenSpec requirements and scenarios so reviewers can track what they have validated, flag content that needs revision, leave notes and resume later without altering the authoritative specification files.

## Requirements

### Requirement: Review states and independence

Each requirement and each scenario SHALL support the review states `Not Reviewed`, `Reviewed` and `Needs Revision`. The state SHALL be stored independently for each element and SHALL NOT be inferred from task completion, implementation status, test results or official OpenSpec validation. A requirement that contains scenarios SHALL allow its own content and each scenario to be reviewed separately.

#### Scenario: Mark a requirement reviewed

- **WHEN** the user marks a requirement as reviewed
- **THEN** that requirement records `Reviewed` and its scenarios keep their individual states

#### Scenario: Flag a scenario

- **WHEN** the user marks a scenario as needing revision
- **THEN** the scenario records `Needs Revision` and displays an explicit labeled indicator

#### Scenario: Review does not change implementation

- **WHEN** every scenario of a requirement is reviewed
- **THEN** task checkboxes, delta operations and source files remain unchanged

### Requirement: Review actions and local notes

The Explorer SHALL let the user mark requirements and scenarios as reviewed or as needing revision, add an optional local note to either element, filter by review state, navigate to the next pending element and consult review progress for a capability and for a change. A note SHALL be associated with the reviewed element and SHALL NOT be written into the OpenSpec Markdown. The user SHALL be able to close the Explorer and resume from persisted review state later.

#### Scenario: Add a note

- **WHEN** the user adds a note to a requirement and confirms
- **THEN** the note is stored locally and shown with that requirement without changing its Markdown file

#### Scenario: Next pending element

- **WHEN** the user requests the next pending element
- **THEN** the Explorer selects the next unreviewed or needs-revision requirement or scenario in document order

#### Scenario: Resume later

- **WHEN** the user reopens the Explorer in the same workspace
- **THEN** previously stored review states and notes are restored

### Requirement: Local review persistence

Review data SHALL be stored locally by iKanban, preferably under `.ikanban`, in a location separate from every OpenSpec source document. Each record SHALL identify the workspace, the source-relative document path, the reviewed element, the review state, a content hash of the reviewed content, the review timestamp and an optional note. Records SHALL NOT use line numbers as permanent element identifiers. Persistence SHALL be atomic enough that a failed write does not corrupt previously stored review data, and data from different workspaces SHALL remain isolated.

#### Scenario: Separate storage

- **WHEN** a review state is saved
- **THEN** the corresponding OpenSpec Markdown file remains byte-for-byte unchanged

#### Scenario: Workspace isolation

- **WHEN** two workspaces contain OpenSpec elements with the same relative paths and titles
- **THEN** each workspace reads and writes only its own review records

#### Scenario: Failed write

- **WHEN** persisting a review update fails
- **THEN** the previous review data remains readable and the user receives an actionable error

### Requirement: Review progress

The feature SHALL compute review progress from the stored review states. A requirement with scenarios SHALL count its own content and all of its scenarios, and SHALL be fully reviewed only when all of them are `Reviewed`. Capability and change review progress SHALL be derived from their requirements and scenarios and SHALL be displayed separately from implementation progress.

#### Scenario: Requirement with scenarios

- **WHEN** a requirement is reviewed and one of its two scenarios is still not reviewed
- **THEN** the requirement is not reported as fully reviewed

#### Scenario: Capability progress

- **WHEN** a capability has four requirements each with two scenarios and all are reviewed
- **THEN** its review progress reports all requirements and scenarios as reviewed

#### Scenario: Change review progress

- **WHEN** an active change contains deltas from two capabilities
- **THEN** its review progress aggregates only the elements associated with that change

### Requirement: Content-based invalidation

When previously reviewed content changes semantically, the feature SHALL invalidate the corresponding review and show a `Content Updated` indicator. Previous notes SHALL be preserved and identified as referring to an earlier version. Changes that are exclusively visual or formatting-only SHALL NOT invalidate a review when the semantic content is unchanged.

#### Scenario: Requirement text changed

- **WHEN** the body of a reviewed requirement changes semantically
- **THEN** its review becomes `Content Updated` and its earlier note remains available as a previous-version note

#### Scenario: Scenario changed

- **WHEN** a reviewed scenario's steps change
- **THEN** only that scenario's review is invalidated while the requirement's own review remains

#### Scenario: Formatting only

- **WHEN** only whitespace or Markdown formatting changes without changing the semantic text
- **THEN** the review remains valid

#### Scenario: Deleted element

- **WHEN** a reviewed element no longer exists in the source
- **THEN** its review record is retained as historical data and is not shown as current progress

### Requirement: Review safety and errors

Review writes SHALL require a trusted workspace and SHALL fail with an actionable message when trust is absent or storage is unavailable. A malformed or partially unreadable review store SHALL NOT prevent reading OpenSpec content; the Explorer SHALL report the problem and allow the user to continue without losing unaffected review records.

#### Scenario: Untrusted workspace

- **WHEN** the user attempts to mark an element as reviewed in an untrusted workspace
- **THEN** the action is blocked, no review file is written and the reason is shown

#### Scenario: Corrupt review store

- **WHEN** the local review store cannot be parsed
- **THEN** the Explorer reports the problem, keeps OpenSpec navigation available and does not delete the unreadable data

#### Scenario: Missing element during selection

- **WHEN** the selected element is removed while the review action is in flight
- **THEN** the Explorer reports the missing element and leaves other review records intact
