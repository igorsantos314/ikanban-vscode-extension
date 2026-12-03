# Tasks

## 1. Layout and top bar

- [x] 1.1 Replace the two-pane shell with a three-column grid, two resizable dividers, lateral collapse and a Reset Layout action; test pointer and keyboard resizing, bounds and restoration.
- [x] 1.2 Persist layout preferences per workspace and keep source readable at narrow widths with automatic collapse/stacking; test 640px, 960px and wide layouts.
- [x] 1.3 Add the compact top bar with project, entry point, Back, Forward, Refresh, New Flow, Filters, Reading, Focus and Tree/Graph controls; test that the bar does not duplicate the panel content and remains usable when narrow.
- [x] 1.4 Add independent scrolling for the three panels and local loading/error states; test that one panel's loading does not block the others.

## 2. Source Reader

- [x] 2.1 Add the source header with qualified name, owner, function name, relative path, signature, language and stale indicator; test a method, a constructor and a function.
- [x] 2.2 Render complete source with line numbers, original indentation, language highlighting and independent scroll; test async Dart, TypeScript and JavaScript source, strings containing braces, Unicode and comments.
- [x] 2.3 Add Open in Editor, Copy Code, Pin Function, Explore Calls, Find Callers and Explore From Here actions with exact-source copy semantics; test each action and the large-source/unsafe-range fallbacks.
- [x] 2.4 Add the Calls, Implementations and Dependencies views to the details area; test Load Direct Calls, candidate binding and the incomplete-dependency caveat.

## 3. Interactive call sites

- [x] 3.1 Build a source line/segment model from provider call-site ranges and render non-overlapping call-site spans with accessible names; test single-line, multi-line, overlapping, out-of-range, Unicode and comment/string cases.
- [x] 3.2 Add the call-site inspection strip with Select, Add to Exploration and Open in Editor; test navigation to a loaded target and back to the origin.
- [x] 3.3 Add an explicit resolve action for unresolved calls and ensure no hover/definition/reference request is made for every token; test that no provider call occurs on plain render.
- [x] 3.4 Add keyboard activation for call-site spans and visible focus; test keyboard-only inspection and navigation.

## 4. Dependencies panel

- [x] 4.1 Build the dependency view from loaded edges, candidates, owner context and call sites, with explicit labels for calls, candidates and manual bindings; test each section.
- [x] 4.2 State clearly that the list is call-hierarchy based and may be incomplete; test the message when the provider gives no completeness guarantee.
- [x] 4.3 Add navigation from each dependency to the target and to its call site; test the actions.

## 5. Pinned Reading Mode

- [x] 5.1 Add pin state, a maximum of ten pins, source retrieval on pin, duplicate prevention and clear-on-new-session behavior; test the limit and duplicate cases.
- [x] 5.2 Render each pin with qualified name, owner, file, line numbers, complete source, language and relationship summary; test multiple languages and long names.
- [x] 5.3 Add reorder, remove, refresh and Open in Editor actions with keyboard support; test order persistence and removal.
- [x] 5.4 Add stale and unavailable source states per pin; test a changed document and an unresolved range.
- [x] 5.5 Verify Reading Mode never concatenates functions into a synthetic source file and keeps independent labels and line numbers.

## 6. Focus Mode

- [x] 6.1 Add Focus Mode that snapshots the layout, hides project and flow panels, maximizes the reader and preserves breadcrumbs and essential actions; test enter, work and exit.
- [x] 6.2 Restore the exact previous widths, collapsed panels, reader mode and selection on exit; test repeated enter/exit.
- [x] 6.3 Ensure Focus Mode works with Reading Mode and keyboard-only exit; test both.

## 7. Graph controls and context preservation

- [x] 7.1 Add pan, zoom in/out, fit to view, reset zoom, center selected and focus selected branch using the existing occurrence graph; test each action issues no provider request.
- [x] 7.2 Preserve node positions for existing occurrences, lay out only new occurrences and avoid continuous relayout; test incremental expansion and view switching.
- [x] 7.3 Add a keyboard-accessible graph node list or equivalent selection path; test selection and expansion without a pointer.
- [x] 7.4 Add relationship labels/styles for calls, candidates, manual bindings, cycles and unresolved relationships that do not rely on color alone; test the accessible text.

## 8. Breadcrumbs, history and visual system

- [x] 8.1 Verify breadcrumbs use the selected occurrence path, remain clickable and survive shared-symbol paths; add tests for two paths to the same symbol.
- [x] 8.2 Make back/forward skip removed occurrences and fall back safely; test branch discard and history trimming at 50 entries.
- [x] 8.3 Apply the iKanban visual system with theme variables for Light, Dark and High Contrast, reduced motion and forced colors; add component/CSS tests for focus indicators and non-color distinctions.
- [x] 8.4 Add keyboard tests for panels, tree, graph list, reading pins and focus mode.

## 9. Verification and documentation

- [x] 9.1 Run `npm run check` and fix all type, lint and unit failures.
- [x] 9.2 Run the React component tests for layout, source reader, call sites, dependencies, reading mode and focus mode.
- [x] 9.3 Run the Extension Host tests for source retrieval and call-site behavior when providers are available; classify unavailable providers as BLOCKED.
- [x] 9.4 Perform a visual pass in Light, Dark and High Contrast and at narrow/wide widths; record evidence or state that visual review is pending.
- [x] 9.5 Update `README.md`, `docs/code-flow-poc.md` and the QA matrix rows covered by this change.
