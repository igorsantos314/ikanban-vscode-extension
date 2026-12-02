# Proposal

## Why

The explorer can now find a project, file and symbol, but the reading experience is still two panes with a details list. Source is displayed without its signature context, call sites are only highlighted on line numbers, there is no way to pin related functions, no reading or focus mode, and the graph lacks explicit navigation controls. Developers still have to hold multiple functions in memory or switch editor tabs.

This change turns the projection into a comprehension workspace: a three-panel investigation layout, a complete source reader with interactive call sites, a dependencies view, pinned reading sessions and a distraction-free focus mode.

## What Changes

- Replace the two-pane split with three resizable panels: Project and Symbols (about 22%), Flow Explorer (about 33%) and Source Reader (about 45%). Each lateral panel can be collapsed; a **Reset Layout** action restores the default proportions; narrow windows stack or collapse panels without making source unreadable.
- Add a compact top bar with the feature name, current project, current entry point, back, forward, refresh, new flow, filters, reading mode and focus mode. Keep it free of dashboard cards and metrics.
- Complete the Source Reader: qualified name, owning class, function name, relative path, signature, complete body, original line numbers, original indentation, language, stale-source indicator and syntax highlighting. Provide Open in Editor, Copy Code, Pin Function, Explore Calls, Find Callers and Explore From Here. Never replace source with a generated description and never silently truncate.
- Add interactive call-site navigation. When the provider reports call-site ranges, highlight them discreetly in the source, allow selecting a call to inspect its destination, select or add the destination to the current exploration, and navigate back to the originating function. Resolve an unresolved call only on explicit user interaction; never request hover, definition or reference information for every token and never use regular-expression text matching as symbol evidence.
- Add a Dependencies panel for direct calls, owning classes, interfaces, implementation candidates, reliably identified fields/types and call-site locations. It SHALL clearly state that call hierarchy is not a complete dependency analysis.
- Add Reading Mode with up to ten pinned functions per session. Pins are read vertically in a user-controlled order, preserve function identity, owner, file, line numbers, complete source and relationship to the exploration, and support remove and reorder. Pins fetch source on demand and respect the existing source cache and memory budget.
- Add Focus Mode: hide the project explorer, reduce secondary controls, preserve breadcrumbs, maximize the Source Reader or Reading Mode, and restore the previous layout and exploration state on exit.
- Improve the graph with pan, zoom in, zoom out, fit to view, reset zoom, center selected node and focus selected branch. Preserve existing positions where possible, avoid continuous relayout, avoid long animations and never create an edge without provider evidence.
- Improve breadcrumbs and navigation history: clickable actual selected path, preserved expanded branches, back and forward over a bounded history, and safe fallback when an occurrence disappears.
- Apply the iKanban visual system with VS Code theme variables, Light/Dark/High Contrast support, clear typography hierarchy, discreet borders, low noise, localized loading, independent panel scrolling, visible focus and keyboard navigation.

## Capabilities

### New Capabilities

- `code-flow-reading-workspace`: three-panel investigation layout, complete Source Reader, interactive call-site navigation, Dependencies panel, pinned Reading Mode and Focus Mode.

### Modified Capabilities

- `code-flow-ui`: three-panel layout and compact top bar, source/details structure, graph navigation controls, breadcrumb/history behavior and theme/accessibility requirements.

## Impact

- **Webview**: new layout shell and panel resizing/collapse, top bar actions, source reader header and call-site segmentation, dependencies view, reading state and pinned list, focus-mode state and style, graph controls and viewport actions, keyboard navigation.
- **State**: layout, reader mode, pins, focus state, call-site inspection and history; no provider query on view or mode changes.
- **Host/protocol**: pin source retrieval reuses the existing source request; call-site inspection reuses loaded edges; no new provider analysis is required for view switching. Optional explicit call-site resolution may use definition navigation only on request.
- **Styling**: three-column responsive grid, panel dividers, focus mode, reading cards, source line/call-site spans, high-contrast and reduced-motion rules.
- **Tests**: layout resizing/collapse/reset, source completeness metadata, interactive call-site selection, dependencies caveat, pin limit/order/removal, focus restore, graph controls and view switching without provider calls, keyboard and theme tests.
- **Compatibility**: existing tree, graph, search and project-entry behavior remains. No source file is modified and no project code is executed.
