# Proposal

## Why

A task's UUID and its column directory are the stable identifiers an agent needs to act on the board, but the interface never shows them. To reference a task in a prompt, a user must currently open the task YAML file or infer the column from its title, which is slow and error-prone. Surfacing the identifiers makes the board self-describing for AI-assisted workflows.

## What Changes

- Show a discreet short task-ID prefix above the title on every task card, in both `expanded` and `compact` densities. The full UUID SHALL remain available through the tooltip and accessible name.
- Show the full task UUID in the task dialog once the task exists, with a copy action and transient copy feedback. The creation dialog SHALL hide the ID until the first successful autosave creates the task.
- Show the column ID discreetly in each column header so a column can be cited with the exact storage identifier alongside the task ID.
- Add a small shared formatter for the short task ID and muted monospace styles that match the existing metadata visual language.
- Keep the identifiers display-only: no YAML, protocol, persistence or ID-generation changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `kanban-ui`: task cards and the task dialog expose task identity, column headers expose the column ID, and the compact density may include the short task ID.

## Impact

- **Webview**: `TaskCard`, `BoardColumn`, `TaskDialog`, shared ID formatting helper, `styles.css` and their tests.
- **Docs**: brief README/skill note that the visible IDs can be cited to an agent.
- **No changes** to `Task`/`Column` types, YAML schemas, the host message protocol, repositories or indexing; both `TaskView.id` and `ColumnView.id` already flow to the webview.

## Assumptions

- The short task ID is the first 8 characters of the UUID; the full UUID is shown in the dialog.
- The short ID is shown in both card densities. `compact` gains one discreet ID line above the title; the rest of its minimal presentation is unchanged.
- The copy action uses the browser clipboard API; if it is unavailable, the full ID stays visible and selectable and no error state is required.
- The column ID is display-only, with no copy action.
