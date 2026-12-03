# Proposal

## Why

The engine can load a bounded graph, but developers still need a comfortable interface that reveals complexity progressively. The product target is the supplied iKanban Business Flow Explorer design: a three-region workspace with a flow library, a BPMN-inspired canvas and a node inspector, using the existing iKanban visual system in Light, Dark and High Contrast themes. A graph that exists only in memory does not make software behavior understandable.

This is the third of five sequential changes. It depends on `business-flow-schema` and `business-flow-engine` being complete and does not depend on the still-pending `code-flow-instrumented-validation` change. The sequence is: **schema → engine → interface → Agent Skill distribution → instrumented validation**.

## What Changes

- Add Business Flow Explorer as an additional iKanban product area and command entry point. Preserve the Board, OpenSpec Explorer and Code Flow Explorer; this feature SHALL NOT replace them.
- Implement the three-region layout from the reference design: Flow Library on the left, Flow Canvas in the center and Node Inspector on the right. The default proportions SHALL be approximately 20% / 50% / 30%, all regions SHALL be resizable, and both lateral regions SHALL be collapsible. Add a Focus Mode that maximizes the canvas or the inspector without losing the current graph.
- Implement the compact product header and flow header: product name, area name, project context, flow title, category/breadcrumb, validation state and canvas controls. Keep essential controls usable in a narrow webview.
- Implement the Flow Library: search, categories or tags, flow title and short description, language/project context, validation state, recently opened flows, refresh action and meaningful empty states. Listing SHALL NOT parse every graph. When no flows exist, show instructions to install the Agent Skill, an example generation request and an action to open the local skill documentation.
- Implement the BPMN-inspired canvas using the reference design's visual semantics without claiming BPMN 2.0: compact start pill, distinguishable successful and unsuccessful end pills with labels/icons, function cards with title/summary/owner/source indicator, decision diamonds with a concise question, subprocess cards with outcome summary and a visible expand control, restrained error-handler cards, persistence cards with a database indicator, external-call cards with an integration indicator, and dashed unresolved cards.
- Distinguish edges by line style and explicit labels as well as color: normal sequence, function call, conditional branch, expected failure, exception handling, return, manual and inferred. Support loop representation and the manual/inferred distinction established by the engine.
- Implement canvas interactions: pan, zoom, fit to view, reset zoom, center selected node, expand subprocess, collapse subprocess, open subflow separately, return to overview and follow a transition. Maintain stable positions; do not recompute layout continuously or reposition the whole diagram after every interaction.
- Implement the Node Inspector: title, type, short summary, detailed description, evidence status, owner class, associated function and relative source path; responsibilities; inputs and outputs; business rules; error handling; source reference with **View Source Code**; and related incoming/outgoing paths already loaded. Hide empty sections. Selection SHALL NOT expand the node or load all related sources.
- Reuse the existing source reader for **View Source Code**, **Open in Editor**, **Copy Code** and **Explore in Code Flow Explorer**. Add **Open YAML** for the read-only definition. Do not store full source in YAML or render arbitrary HTML from descriptions.
- Implement navigation and context preservation: breadcrumb path, transition following, return to parent, back/forward history, selection recovery after collapse or update, preserved viewport when possible, and an explicit stale marker when an invalid update leaves the last valid graph visible.
- Implement update behavior in the interface: refresh only affected content, identify stale content, offer **Refresh References** and **Update Flow Instructions**, and do not represent stale content as current.
- Support Light, Dark and High Contrast themes using existing iKanban CSS variables. Support reduced-window layouts, visible focus, keyboard reachability, accessible names, non-color edge/node distinctions, and reduced/unnecessary animation.
- Add component, reducer and integration tests for the library, canvas, inspector, navigation, limits, stale updates and accessibility. Add stable test hooks for the later instrumented UI suite; full screenshot and human acceptance remain in the final validation change.

## Capabilities

### New Capabilities

- `business-flow-ui`: product entry point, three-region workspace, Flow Library, BPMN-inspired canvas, Node Inspector, navigation, source and Code Flow integration, themes, updates and accessibility.

### Modified Capabilities

- None. Existing product areas and their requirements remain unchanged.

## Impact

- **Webview**: new business-flow area, reducer/state, library, canvas, node components, edge components, inspector, toolbar, breadcrumbs and focus/resize controls.
- **Shared styles**: reuse the iKanban design tokens and add business-flow-specific node and edge styles for all supported themes.
- **Host protocol**: flow library requests, open/expand/collapse/discard requests, source and Code Flow handoff, update notifications and diagnostics.
- **Existing integration**: source reader reuse, Open in Editor, Code Flow handoff and Open YAML; no automatic static analysis.
- **Tests**: component tests, reducer tests, layout persistence tests, accessibility tests and stable test hooks. Full E2E, visual evidence and performance belong to the final validation change.
- **Compatibility**: additive product area; the board, OpenSpec Explorer and Code Flow Explorer remain available and unchanged.
