# Proposal

## Why

Two usability regressions make the iKanban webview feel unreliable when it is used next to the code it describes.

First, the OpenSpec Explorer can render the same change task more than once. The reported case is the `move-database-package-to-api` change, whose `tasks.md` contains one entry per line (`1.1`–`1.4`, `2.1`), yet the Explorer shows each entry repeated. Reading a task list that appears to contain twice the work is misleading and makes the Explorer unusable for the project that needs it most.

Second, switching to another editor tab and returning to the iKanban panel resets the board to the beginning. The panel is created with `retainContextWhenHidden: false`, so VS Code destroys the webview context while it is hidden and recreates it on return; the new context starts from the initial board page and scroll offset. The same loss affects the OpenSpec Explorer selection, expanded tree, active tab and reading mode. The existing specifications already promise that switching product areas preserves position, but they do not cover hiding the whole panel behind another editor tab or reloading the webview.

## What Changes

- Make OpenSpec task presentation idempotent: loading, re-sending or refreshing the same change SHALL NOT append or repeat task rows, and each source task SHALL render exactly once while genuinely distinct duplicate lines remain distinct.
- Add a regression test that feeds the reported task list, loads it twice through the same contract used by the Explorer and asserts that the rendered task count does not grow and that no task row is repeated.
- Preserve webview view state across hide/show and reload: active product area, board per-column scroll offset, loaded pages/cursors when still valid, OpenSpec selected element, expanded nodes, active tab, reading mode and split position.
- Keep the existing single reused panel, but stop destroying its content on tab switches (`retainContextWhenHidden`), while also persisting a compact, versioned view state so a full webview reload or extension-host restart restores the same position.
- Stop the visibility handler from forcing a resetting refresh on every reveal. Refresh only when the data actually changed, or re-apply the saved position after the refresh.
- Debounce scroll/state writes and restore after layout, without fighting user input, and discard state that is stale for the current workspace/area.
- Document the behavior in the README/CHANGELOG and keep the existing workspace-scoped storage rules.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `openspec-explorer`: tasks are presented exactly once per source task across loads and refreshes; the Explorer restores its selected element, expanded tree, tab, mode and reading position after the webview is hidden and shown again or reloaded.
- `kanban-ui`: the board restores each column's scroll position and loaded page state when the webview is hidden and shown again or reloaded, and a visibility refresh does not jump the user back to the top.
- `vscode-integration`: the webview panel preserves context while hidden and persists a versioned view state across reloads; the visibility refresh is idempotent and does not reset the user's position.

## Impact

- **Host**: `src/vscode/boardPanel.ts` panel creation options, visibility handling and state lifecycle; possibly a small host/state message or an initial state injection in `src/vscode/webviewHtml.ts`.
- **Webview**: `src/webview/App.tsx`, `src/webview/state/boardState.ts`, `src/webview/openspec/OpenSpecExplorer.tsx`, `src/webview/openspec/state.ts`, `src/webview/openspec/OpenSpecDetails.tsx` and a new view-state persistence module.
- **OpenSpec model**: `src/infrastructure/openspec/semantics.ts` and `src/infrastructure/openspec/project.ts` if the duplicate is produced during parsing/merging rather than rendering.
- **Tests**: new webview persistence and scroll-restoration tests, OpenSpec task-count idempotence tests, and an Extension Host test for the panel options/visibility behavior.
- **Compatibility**: no board or OpenSpec file format changes; no new dependency; storage keys are versioned and invalid values fall back to the current default.
- **Out of scope**: changing task YAML or OpenSpec Markdown, adding editing to the Explorer, and the already-completed Code Flow removal.
