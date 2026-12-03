# Code Flow — Reading Workspace Report

Date: 2026-12-03

Evidence record for `code-flow-reading-workspace`.

## What changed

- Replaced the two-pane exploration layout with three panes: project/symbols,
  flow explorer and source reader. The two dividers are pointer- and
  keyboard-resizable; lateral panels can be collapsed; Reset Layout restores
  22/33/45. Layout is persisted per workspace in webview local storage.
- Added a compact top bar with project/entry context, Back, Forward, Refresh,
  New Flow, Reset Layout, Reading, Focus and Tree/Graph.
- Reworked the Source Reader header to show the qualified name, owner, path,
  language, signature and stale state, with Open in Editor, Copy Code,
  Pin Function, Explore Calls, Find Callers, Explore From Here, Resolve and
  Refresh Node.
- Added an interactive call-site projection. Provider call-site ranges are
  split into non-overlapping source spans; selecting one opens a destination
  inspector with Select, Add to Exploration and Open in Editor. Multi-line,
  overlapping, Unicode and out-of-range ranges are handled safely.
- Added a Dependencies tab listing direct calls, implementation candidates and
  owner context, with an explicit call-hierarchy-not-complete-dependency
  caveat.
- Added Reading Mode with up to ten pinned functions, per-card identity, owner,
  path, line range, relationship path, complete source, stale warning, reorder,
  remove, refresh, copy and Open in Editor.
- Added Focus Mode, which snapshots the layout, hides project and flow panes,
  keeps breadcrumbs and restores the previous layout on exit.
- Added graph controls: zoom in/out, Fit to View, Reset Zoom, Center Selected,
  Focus Selected Branch and a keyboard-accessible Graph nodes selector.
- Preserved graph positions across incremental updates and switched view mounts.
- Added responsive CSS for narrow windows and reading/focus surfaces.

## Verification

| Command | Result |
|---|---|
| `npm run check` | PASSED — 84 files / 655 tests |
| `npm run test:integration` | PASSED — 56 tests |

Component tests cover layout resizing/collapse, source metadata and
highlighting, call-site segmentation/inspector, dependencies caveat, pin limit,
reorder/remove, Reading Mode, Focus Mode restoration, graph branch focus and
graph controls, breadcrumbs and history behavior.

## Notes

- The Source Reader renders real source as escaped text; call-site ranges come
  from provider edges, not regular-expression matching.
- Unresolved nodes expose an explicit Resolve action through Refresh Node; no
  hover/definition/reference request is issued for every token.
- Reading Mode is a separate user-controlled reading stack; functions are not
  concatenated into a synthetic source file.
- Visual screenshots were not generated in this change. Visual review is
  **PENDING HUMAN REVIEW**; human acceptance remains pending.
