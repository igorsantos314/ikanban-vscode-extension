# Spec Delta

## ADDED Requirements

### Requirement: Task identity on cards

Every task card SHALL display a short task identifier on its own line above the title. The short identifier SHALL be derived from the task's stable UUID by taking its leading 8 characters. It SHALL use a muted monospace style, SHALL be visually subordinate to the title and SHALL NOT be editable. The full UUID SHALL remain available through the element's tooltip and accessible name. The identifier SHALL be display-only and SHALL NOT change the card's open, drag or keyboard-move behavior. The identifier SHALL appear in both `expanded` and `compact` densities.

#### Scenario: Expanded card shows the short ID

- **WHEN** a persisted task is displayed in `expanded` density
- **THEN** the card shows the first 8 characters of its UUID above the title

#### Scenario: Compact card shows the short ID

- **WHEN** a persisted task is displayed in `compact` density
- **THEN** the card shows the short ID on its own line above the one-line title

#### Scenario: Full ID is available

- **WHEN** the user hovers or focuses the short ID, or a screen reader announces it
- **THEN** the full task UUID is exposed through the tooltip and accessible name

#### Scenario: ID stays stable

- **WHEN** the user edits the task title, description or column, or moves the card
- **THEN** the displayed short ID remains the same

#### Scenario: ID does not change card behavior

- **WHEN** the user clicks, presses `Enter` or starts a drag on the short ID line
- **THEN** the card opens or moves exactly as when the same interaction starts on the title

### Requirement: Column identity in the header

Each column header SHALL display the column's persisted ID in a muted monospace label adjacent to its title. The label SHALL use the exact column ID rather than a value derived from the title, so a renamed column keeps its original identifier. A long ID SHALL truncate without displacing the status dot, title, count or actions, and the full value SHALL remain available through the tooltip and accessible name. The label SHALL be display-only.

#### Scenario: Header shows the column ID

- **WHEN** a column is displayed
- **THEN** its header shows the exact persisted column ID next to the title

#### Scenario: Rename keeps the ID

- **WHEN** the user renames a column so its title differs from its ID
- **THEN** the header shows the unchanged persisted column ID

#### Scenario: Long column ID

- **WHEN** a column ID is longer than the available header width
- **THEN** the ID truncates and the title, count and actions remain visible

#### Scenario: Full ID is available

- **WHEN** the user hovers or focuses the column ID
- **THEN** the full column ID is exposed through the tooltip and accessible name

### Requirement: Task identity in the dialog

When an existing task is open, the task dialog SHALL display the full stable UUID as read-only metadata in its metadata area, in a selectable monospace style. A copy action SHALL place the full UUID on the clipboard and show transient confirmation without changing the task. When the clipboard is unavailable, the copy action SHALL fail without an unhandled error and the ID SHALL remain visible and selectable. A creation dialog SHALL NOT display an ID before a task exists; after the first successful autosave creates the task, the ID SHALL appear in the open dialog without closing or reloading it. The ID SHALL NOT be submitted as part of the editable task payload and SHALL NOT change when the task is edited.

#### Scenario: Existing task shows the full ID

- **WHEN** the user opens an existing task
- **THEN** the dialog shows its full UUID as read-only metadata

#### Scenario: Copy the task ID

- **WHEN** the user activates the copy action next to the task ID
- **THEN** the full UUID is written to the clipboard and a transient confirmation is shown

#### Scenario: Clipboard unavailable

- **WHEN** the copy action is activated in an environment without clipboard access
- **THEN** no unhandled error occurs and the full ID remains visible and selectable

#### Scenario: Creation dialog has no ID

- **WHEN** the user opens the dialog to create a task
- **THEN** no task ID is displayed before the task is saved

#### Scenario: ID appears after the first save

- **WHEN** a new task is autosaved successfully while its dialog remains open
- **THEN** the full ID appears in the dialog metadata without closing or reloading

#### Scenario: ID is read-only

- **WHEN** the user edits any task field
- **THEN** no ID input is offered and the displayed UUID is unchanged

### Requirement: Compact card presentation

When the `compact` density is selected, every task card SHALL render three lines: a short task ID line, a title line and a metadata line. The short ID SHALL use the first 8 characters of the task UUID and SHALL expose the full UUID through its tooltip and accessible name. The title line SHALL contain only the title, truncated to one line with an accessible full-title alternative. The metadata line SHALL contain the priority icon, checklist progress when present, tag icons when present, and the short local deadline when present. Compact cards SHALL NOT render the description, tag text labels, updated timestamp, checklist progress bar or action buttons. The `expanded` density SHALL remain the complete card presentation and SHALL also show the short task ID above the title. The selected density SHALL apply to every card at once, remain switchable without reloading the board and persist for the workspace.

#### Scenario: Compact renders three lines

- **WHEN** a task with a description, tags, a checklist, a deadline and priority is displayed in compact density
- **THEN** the card shows a short ID line, a one-line title and one metadata line with priority, checklist count, tag icons and deadline

#### Scenario: Compact omits heavy content

- **WHEN** a card is displayed in compact density
- **THEN** no description, tag text label, updated timestamp, progress bar or action button is rendered

#### Scenario: Long title in compact

- **WHEN** a compact card title exceeds the available width
- **THEN** the title is truncated to one line and the full title remains available to assistive technology

#### Scenario: Expanded is unchanged

- **WHEN** the user switches back to expanded density
- **THEN** descriptions, tag labels, timestamps, checklist bars and deadlines reappear without changing board data, and the short task ID remains visible

#### Scenario: Density persists

- **WHEN** the user reloads or reopens the board after choosing compact
- **THEN** the board restores the compact density for that workspace

#### Scenario: Default density

- **WHEN** the workspace has no saved density preference
- **THEN** the board uses the expanded density

## MODIFIED Requirements

### Requirement: Card density preference

The board SHALL offer a card density control with `expanded` and `compact` layouts. `expanded` SHALL be the default and SHALL preserve the complete card presentation. `compact` SHALL show the short task ID on its own line above a one-line title, then a priority icon, checklist progress when present, tag icons when present and the short local deadline when present, omitting the description preview, tag text labels, last-updated metadata, checklist progress bar and action buttons. The selected density SHALL be persisted and restored for the workspace, SHALL apply to every card at once, and SHALL remain switchable without reloading the board. Both densities SHALL keep the card's edit, delete and move actions reachable by pointer and keyboard.

#### Scenario: Switch to compact

- **WHEN** the user selects the compact density
- **THEN** every card immediately shows the short task ID, the one-line title and the metadata line with priority, checklist progress, tag icons and deadline

#### Scenario: Switch back to expanded

- **WHEN** the user selects the expanded density
- **THEN** descriptions, tag labels, last-updated metadata and the complete card presentation reappear, while the short task ID stays visible

#### Scenario: Density persists

- **WHEN** the user reloads or reopens the board after choosing compact
- **THEN** the board restores the compact density for that workspace

#### Scenario: Default density

- **WHEN** the workspace has no saved density preference
- **THEN** the board uses the expanded density

#### Scenario: Compact cards remain usable

- **WHEN** a task is displayed in compact density and the user hovers, focuses or navigates to it with the keyboard
- **THEN** the task can still be opened, deleted and moved, and the priority and tags expose accessible names despite their icon-only presentation

## REMOVED Requirements

### Requirement: Two-line compact card

**Reason**: The compact density now shows the short task ID on its own line above the title, so an exactly-two-line contract no longer describes the intended presentation.

**Migration**: No data migration. Update the compact card layout and styles to render the ID line, the one-line title and the metadata line; the requirement is replaced by `Compact card presentation`.
