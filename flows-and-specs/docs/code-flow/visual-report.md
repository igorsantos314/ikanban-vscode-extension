# Code Flow Visual Report

Date: 2026-12-03

## Evidence directory

`docs/code-flow/evidence/2026-12-03/`

| Artifact | Scenario | Review |
|---|---|---|
| `codeflow-project-explorer.png` | Three-pane workspace with project tree and reading/search state | Inspected |
| `codeflow-dart-flow.png` | Dart flow, project symbols, Source Reader, call-site highlights | Inspected |
| `codeflow-graph-mode.png` | Graph projection with toolbar and selected root | Inspected |
| `codeflow-reading-mode.png` | Reading Mode with a pinned Dart function | Inspected |
| `codeflow-focus-mode.png` | Focus Mode with maximized reading area and breadcrumbs | Inspected |
| `codeflow-breadcrumbs-history.png` | Selection, breadcrumb return and Back/Forward | Inspected |

## Observations

- The dark theme is readable and uses the iKanban/VS Code surface hierarchy.
- Source code remains the primary visual element.
- The project tree, flow tree/graph and reader are visibly separated.
- Call sites are highlighted in source and have a distinct outline.
- Reading cards preserve function identity, file, line numbers and source.
- Focus Mode hides project/flow panes and retains breadcrumbs.
- The UI test environment shows a Git notification; it is external to iKanban.

## Not yet captured

- Light theme.
- High Contrast theme.
- Reduced-window dimensions.
- TypeScript, React and JavaScript flow screenshots.
- Interface-resolution screenshot.
- Circular-reference screenshot.
- Error state.
- Before/after screenshots for corrected visual defects.
- Automated visual snapshot comparisons.

These items are **PENDING HUMAN REVIEW**; no claim of full visual acceptance is made.
