# Spec Delta

## MODIFIED Requirements

### Requirement: Tasks presentation

The Tasks tab SHALL show total progress, completed task count, pending task count, implementation groups and nested subtasks when present. Each group SHALL show a compact progress bar. Checkboxes and indicators SHALL reflect the real state of the Markdown checklist. Task viewing SHALL be read-only in this release; the user SHALL NOT change task completion from the explorer. Human review state SHALL never be presented as task completion and vice versa. The Tasks tab SHALL render each source task exactly once per document load; loading, re-sending or refreshing the same change SHALL NOT append or repeat task rows. Two distinct source lines with identical text SHALL remain two distinct tasks, and a missing or duplicate view key SHALL NOT collapse unrelated tasks.

#### Scenario: Group progress

- **WHEN** a task group has three completed items out of four
- **THEN** the group shows three of four completed and a seventy-five percent progress bar

#### Scenario: Nested subtasks

- **WHEN** a task contains nested checklist items
- **THEN** the subtasks are shown under their parent with their own completion state

#### Scenario: Read-only tasks

- **WHEN** the user attempts to toggle a task checkbox in the explorer
- **THEN** no file is modified and the displayed state remains the source state

#### Scenario: Reported task list renders once

- **WHEN** a change whose `tasks.md` contains `1.1`–`1.4` and `2.1` exactly once is loaded
- **THEN** each of those tasks appears once in the Tasks tab and the total equals the source count

#### Scenario: Refresh does not append tasks

- **WHEN** the same change is loaded again or its index is refreshed without a source change
- **THEN** the task count and the rendered rows stay the same instead of growing

#### Scenario: Identical text on distinct lines

- **WHEN** two different source lines contain the same task text
- **THEN** both tasks are shown because they are distinct source tasks

## ADDED Requirements

### Requirement: Explorer reading position persistence

The OpenSpec Explorer SHALL preserve the user's reading position when the iKanban webview is hidden behind another editor tab and shown again, and when the webview is reloaded for the same workspace. The preserved position SHALL include the selected element, the expanded tree nodes, the active change tab, the reading mode and the scroll offset of the tree and details panes. A selection that no longer exists SHALL fall back to the project overview without repeating tasks or crashing.

#### Scenario: Return from another editor tab

- **WHEN** the user scrolls and selects an OpenSpec element, opens another editor tab and returns to the iKanban panel
- **THEN** the same element is still selected, the same tree nodes are expanded and the panes keep their scroll offsets

#### Scenario: Reload restores the selection

- **WHEN** the webview is reloaded and the saved selection still exists in the project
- **THEN** the Explorer restores the element, tab, mode and reading position

#### Scenario: Saved selection disappeared

- **WHEN** the saved selection no longer exists after an external edit
- **THEN** the Explorer shows the project overview and remains usable

#### Scenario: Workspace change discards old position

- **WHEN** the active workspace changes
- **THEN** the Explorer does not restore a position saved for the previous workspace
