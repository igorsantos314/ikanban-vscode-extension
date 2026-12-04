# Design

## Context

See `proposal.md` for motivation. Two constraints shape the approach.

The board is paginated: each column loads a first page (20 tasks) and appends pages through an `IntersectionObserver` rooted at `.column-scroll`. A scroll position deep in a column is therefore only meaningful if the pages above it are still loaded. The OpenSpec Explorer keeps its selection, expanded nodes, tab, mode and split position in a reducer that lives only in the webview.

`BoardPanel.show` currently creates the panel with `retainContextWhenHidden: false` and refreshes on every visibility change. VS Code destroys the webview context while it is hidden, so both the paginated DOM and the reducers are recreated from scratch on return. `vscode-integration` already asks for state preservation when switching product areas, but the panel being hidden behind another editor tab is a separate lifecycle path.

## Goals / Non-Goals

**Goals:**

- Returning from another editor tab restores the board and Explorer where the user left them.
- Reloading the webview or restarting the extension host restores a compact UI position for the same workspace.
- A visibility refresh with unchanged data is a no-op for scroll and loaded pages.
- OpenSpec tasks are rendered exactly once per source task through load and refresh cycles.
- Regression tests cover every guarantee above.

**Non-Goals:**

- No change to the YAML board format, OpenSpec Markdown format or task pagination cursors.
- No new dependency and no new network or AI service.
- No persistence of transient UI such as open dialogs, drag state or validation banners.
- No attempt to hide genuine duplicate task lines that exist at different source lines.

## Decisions

### 1. Keep the webview context alive while hidden

Set `retainContextWhenHidden: true` on the single reused panel. This preserves the DOM, so per-column scroll offsets and loaded pages survive a tab switch without re-fetching pages or replaying scroll events.

- **Why:** the paginated board cannot cheaply reconstruct "page 4 of a column" and its scroll offset from a serialized number alone. Keeping the context is the smallest correct fix and there is at most one iKanban panel.
- **Alternative rejected:** serialize the position and re-fetch pages after reveal. It is slower, can change the content under the cursor and needs a restore-to-cursor protocol.
- **Trade-off:** memory is retained while the panel is hidden. Because the extension reuses one panel and the board is bounded by loaded pages, the cost is acceptable; the panel is disposed when the workspace changes.

### 2. Persist a compact, versioned view state

In addition to retaining the context, persist UI-only state with the webview state API (`vscode.getState`/`setState`), falling back to in-memory storage when the API is unavailable (unit tests). The shape is versioned and workspace-scoped:

```
{
  version: 1,
  workspaceKey: string,
  area: 'board' | 'openSpec',
  scroll: Record<string, { top: number; left: number }>,
  pages: Record<string, {
    cursor: { position: number; taskId: string } | null,
    hasMore: boolean,
    tasksRevision: string
  }>,
  explorer: {
    selectedKey?: string,
    expanded: Record<string, boolean>,
    tab: string,
    tabTouched: boolean,
    mode: string,
    splitPercent: number
  }
}
```

Scroll offsets use one keyed map so the board's horizontal scroller, each column and the Explorer's tree/details panes share the same save/restore path.

Only offsets, cursors and identifiers are stored; never task bodies or Markdown. Writes are debounced (~200 ms) and rAF-throttled on scroll. On load the state is validated: unknown version, malformed JSON, oversized payload or a foreign `workspaceKey` is discarded and replaced. The workspace key is injected next to the existing `data-area` attribute in the webview HTML.

- **Why:** retained context does not survive a webview reload, extension-host restart or panel re-creation. Persisted state also gives the tests a deterministic seam.
- **Alternative rejected:** `localStorage` alone. It is shared across panels and survives workspace changes unless manually keyed; the panel-scoped API is a better fit for view state. Existing `localStorage` remains for explicit preferences (active area, card density).
- **Alternative rejected:** persist everything in the host. The host does not need to know scroll offsets, and the round trip would add latency.

### 3. Restore scroll after layout, not by replaying events

Add a `useScrollRestoration` hook that attaches to the board's horizontal scroller, each `.column-scroll` and the Explorer's tree/details panes. It saves `scrollTop`/`scrollLeft` on scroll and restores with `requestAnimationFrame` after content and images settle, clamping to `scrollHeight` and skipping restoration if the user has already scrolled or the key is gone.

- **Why:** restoring too early clamps to zero or fights the user. A small post-layout pass with a clamp is reliable in jsdom and in VS Code.
- **Trade-off:** a one-frame visual settle is possible when the panel is reloaded; when the context is merely hidden, no restoration is needed because the DOM is retained.

### 4. Make task presentation idempotent

Investigation of the reported `move-database-package-to-api` change shows that the on-disk `tasks.md` currently parses to 31 unique tasks, so the current parser does not duplicate the file by itself. The duplication therefore enters either when a document is processed twice or when the same list is rendered/merged twice. The fix makes both boundaries idempotent:

- `parseTasksDocument` deduplicates by source line within one document. A source line can host at most one task; two identical texts on different lines remain two tasks.
- Task render keys use the source path and line, not the array index, so a re-render cannot reuse or duplicate identity.
- `buildOpenSpecProject` adds each `tasks.md` artifact once per change, and the Explorer replaces its element on refresh instead of appending.
- A regression test feeds the reported task list, loads it twice through the same path as the Explorer and asserts the count is stable and the rendered rows match the source.

- **Why:** deduping by line is safe and cannot hide two genuine tasks, which live on different lines.
- **Alternative rejected:** dedupe by task text. It would hide distinct tasks with the same wording and is not a correctness guarantee.

### 5. Make the visibility refresh non-resetting

Keep the visibility refresh so external edits are picked up, but rely on the existing revision merge: `mergeLoadedSnapshot` already keeps previously loaded pages when `tasksRevision` is unchanged. Add two guards:

- The host computes a cheap snapshot fingerprint and does not push a snapshot when nothing changed, so a reveal cannot trigger a reset.
- After a refresh, re-apply the saved scroll only if the rendered height changed; when the context was retained, do nothing.

The OpenSpec refresh already replaces the index and reloads the selected element; it must not clear `expanded`, `tab`, `mode` or `splitPercent`.

- **Why:** the bug is a reset, not a missing refresh. Preserving state while still refreshing keeps the board current.
- **Risk mitigation:** if the revision changes, the affected column resets to page 1 as the pagination spec already requires; other columns keep their state.

## Risks / Trade-offs

- **Retained context memory** → one panel only; tabs and data are bounded by the loaded pages. Measure a large board (hundreds of tasks) before release.
- **Persisted state grows with many columns** → store one number per column and cap the payload; discard oversized state.
- **Scroll restore races with pagination** → clamp after layout and skip restore when the user has already interacted; test with a column that loads a second page.
- **`vscode.getState` absent in tests** → the persistence module accepts an injectable storage and falls back to memory.
- **Duplicate detection too aggressive** → dedupe by line within one document only; two lines with the same text stay distinct and have a test.
- **Stale state after external edits** → validate selected keys against the loaded model and fall back to the overview; never restore a task ID or requirement that no longer exists.

## Migration Plan

1. Add the versioned view-state module and tests; no runtime wiring yet.
2. Set `retainContextWhenHidden: true`, inject the workspace key and wire save/restore for area and board scroll.
3. Wire Explorer state and scroll restoration.
4. Add the task idempotence guard and regression tests.
5. Adjust the visibility refresh and run `npm run check` plus the Extension Host test.
6. Rollback is a revert of the panel option and the state wiring; no data migration is involved and stale state is ignored by version/workspace checks.

## Open Questions

- None that change the specs or the task breakdown. The exact debounce interval and the size cap can be tuned during implementation.
