# Tasks

## 1. Product area and shell layout

- [ ] 1.1 Add `businessFlow` to the product-area model, product navigation and Command Palette entry; verify the area opens independently and existing Board, OpenSpec and Code Flow areas still open.
- [ ] 1.2 Implement the three-column shell with library, canvas and inspector; verify default 20/50/30 proportions and no clipping at the standard viewport.
- [ ] 1.3 Implement pointer and keyboard resizing with bounds and persistence per workspace; verify resize, reload and bounds tests.
- [ ] 1.4 Implement lateral collapse and Focus Mode for canvas and inspector; verify graph, selection and scroll context survive focus enter/exit.
- [ ] 1.5 Implement the narrow-window layout with drawer access to library and inspector; verify essential controls remain reachable at reduced widths.
- [ ] 1.6 Add the compact product/flow header, project context, validation state and canvas control group; verify no essential control is hidden in the narrow layout.

## 2. Flow Library

- [ ] 2.1 Render flow entries with title, short description, tags, language/project context and validation state; verify metadata rendering without loading a graph.
- [ ] 2.2 Implement local search over the bounded metadata list and preserve selection while filtering; verify search and empty-query tests.
- [ ] 2.3 Implement refresh and recently opened flows with a bounded per-workspace list; verify refresh does not open a graph and recents do not exceed the cap.
- [ ] 2.4 Implement the no-project, no-flows and malformed-flow states; verify the empty state exposes the skill installation and documentation actions owned by the fourth change.
- [ ] 2.5 Verify selecting a library entry requests exactly one flow and does not parse unselected flows.

## 3. Canvas and visual language

- [ ] 3.1 Add the business-flow graph snapshot to webview state and a reducer that applies revisions idempotently; verify newer snapshots win and older revisions are ignored.
- [ ] 3.2 Implement custom nodes for start, end, function, decision, subprocess, validation, error-handler, persistence, external-call, return, event and unresolved; verify each shape renders its required labels and indicators.
- [ ] 3.3 Implement success/failure end differentiation and unresolved dashed treatment with text/icon support; verify no semantic distinction relies on color alone.
- [ ] 3.4 Implement custom edges for sequence, call, conditional, failure, exception, return, loop, manual and inferred with labels and line styles; verify each type is distinguishable without color.
- [ ] 3.5 Add one-time top-to-bottom Dagre layout with retained positions and no continuous relayout; verify selection and expansion do not move unrelated nodes.
- [ ] 3.6 Implement pan, zoom, fit, reset, center selected, select, follow transition, expand, collapse, open subflow separately and return to overview; verify each action issues at most one request.
- [ ] 3.7 Verify no Expand All action exists in the toolbar, context menu or command surface.

## 4. Node Inspector

- [ ] 4.1 Render overview, evidence, responsibilities, inputs/outputs, business rules, error handling, source reference and related paths from the selected node; verify empty sections are hidden.
- [ ] 4.2 Clear previous-node information before rendering the next selection; verify no stale details appear during a fast selection change.
- [ ] 4.3 Verify selection does not request source, expand a subflow or load related paths.
- [ ] 4.4 Render error-handler information as trigger, local handling/propagation, result and related nodes; verify handled and propagated cases are distinguishable.
- [ ] 4.5 Add **View Source Code**, **Open in Editor**, **Copy Code**, **Explore in Code Flow Explorer** and **Open YAML** actions; verify each uses the active source reference and reports missing/ambiguous/outdated states.
- [ ] 4.6 Reuse or extract the existing highlighted source reader; verify syntax highlighting, real line numbers, scroll isolation and escaped text rendering.

## 5. Navigation and updates

- [ ] 5.1 Implement breadcrumbs with clickable ancestors and the selected path; verify shared-symbol paths show the occurrence actually selected.
- [ ] 5.2 Implement back/forward history without unbounded growth and with cycle-safe navigation; verify history bounds and cycle tests.
- [ ] 5.3 Implement selection recovery after collapse and update; verify a removed descendant selects the nearest visible parent or shows a recovery state.
- [ ] 5.4 Implement viewport preservation per flow/subflow context; verify returning to a context restores the viewport when possible.
- [ ] 5.5 Apply valid update snapshots and preserve stable selection; verify changed, added and removed nodes are reflected without a full remount.
- [ ] 5.6 Implement the stale-last-valid banner with validation diagnostic, **Retry**, **Refresh References** and **Update Flow Instructions**; verify stale content is never presented as current.

## 6. Themes, accessibility and safe rendering

- [ ] 6.1 Add Light, Dark and High Contrast styles using existing design tokens; verify the graph and inspector keep readable contrast and semantic labels.
- [ ] 6.2 Add accessible names, keyboard reachability and visible focus to all controls; verify keyboard-only library, node, expansion, focus and source actions.
- [ ] 6.3 Add a keyboard-accessible node list equivalent for the canvas; verify selection and expansion work without a pointer.
- [ ] 6.4 Render descriptions as escaped text or restricted Markdown; verify HTML-like input is displayed literally and never executed.
- [ ] 6.5 Respect reduced motion and avoid continuous animation; verify no layout animation runs when reduced motion is requested.

## 7. States and tests

- [ ] 7.1 Implement loading, empty, invalid YAML, missing subflow, unresolved source, inclusion-cycle, limit-reached, stale and request-failure states; verify a local failure does not blank the graph.
- [ ] 7.2 Add stable test hooks for the library, flow card, canvas, node shapes, edges, inspector sections, source action, breadcrumbs, history and focus/resize controls; verify hooks are present in component tests.
- [ ] 7.3 Add component and reducer tests for loading, selection, expansion, collapse, inspector, source actions, navigation, updates, limits and empty states; verify the suite passes.
- [ ] 7.4 Add tests for layout persistence, resizing, focus, narrow window and theme class changes; verify no state loss.
- [ ] 7.5 Run `npm run check` and the webview test suites; record actual results and leave full visual evidence for the final validation change.
