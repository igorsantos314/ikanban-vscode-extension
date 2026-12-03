# Design

## Context

See `proposal.md` for motivation and `specs/business-flow-ui/spec.md` for the behavior contract. The existing webview already has a product-area switch, resizable Code Flow panes, React Flow with Dagre, a source reader with syntax highlighting, theme tokens and a reducer-based state layer. Business Flow should reuse those mechanisms rather than introduce a second design system or a separate webview host.

## Goals / Non-Goals

**Goals:**

- Deliver the reference three-region experience with a clear BPMN-inspired visual language.
- Make selection, expansion and source reading independent and predictable.
- Preserve context across navigation, updates, focus and resizing.
- Remain readable in Light, Dark, High Contrast and narrow windows.

**Non-Goals:**

- A full visual diagram editor, drag-to-connect authoring or BPMN 2.0 compliance.
- Automatic graph analysis, repository indexing or an embedded LLM.
- Full visual-regression and human acceptance evidence (final change).
- Agent Skill authoring or installation internals (fourth change).

## Decisions

### 1. Add a fourth product area through the existing area switch

Extend the existing `App` area model with `businessFlow`, add a product-navigation entry and a Command Palette command, and render a `BusinessFlowExplorer` root component. The board, OpenSpec and Code Flow roots remain mounted only when their area is active, following the current pattern. The area uses `data-area="businessFlow"` for test hooks and styling.

Alternatives considered: a separate webview panel (splits the product and duplicates host wiring) and replacing the Code Flow area (violates non-destructive integration).

### 2. Use a CSS grid with persisted proportions and explicit focus modes

The shell is a three-column grid with library, canvas and inspector. Resize handles update a `BusinessFlowLayout` persisted per workspace in local storage, mirroring `layoutPersistence`. Bounds keep the canvas usable. Collapsing a lateral region stores its width. Focus Mode sets one region to the remaining space and hides the other lateral region without unmounting the graph. At narrow widths the layout collapses to a single primary canvas with drawer access to the library and inspector.

Alternatives considered: fixed flex percentages (no persistence), a split-pane dependency (unnecessary), and unmounting the canvas in Focus Mode (loses viewport and selection).

### 3. Reuse React Flow and Dagre for the canvas, with custom business-flow nodes and edges

The engine supplies a flat serializable graph. A one-time Dagre layout produces top-to-bottom positions, matching the reference design's vertical execution flow, and positions are retained in session/view state. React Flow provides pan, zoom, fit, reset, centering and keyboard-accessible node selection. Custom node components render start/end, function, decision, subprocess, validation, error-handler, persistence, external-call, return, event and unresolved shapes. Custom edge components render labels and line styles by semantic type.

Alternatives considered: hand-built SVG (duplicates pan/zoom/selection and accessibility work) and reusing Code Flow's card-only node types (cannot express decisions, subprocess outcomes or end states).

### 4. Visual semantics use shape, label and style, with theme-aware tokens

Node shapes and edge styles are semantic, not decorative. Start and end use pills; decision uses a diamond; unresolved uses a dashed outline; persistence/external-call use icons with labels; manual/inferred edges use dashed or double styles plus labels. Colors come from existing `--vscode-*` and `--ikanban-*` tokens with safe fallbacks, so Light, Dark and High Contrast remain readable. No semantic distinction relies on hue alone.

Alternatives considered: hard-coded reference colors (breaks themes and contrast) and color-only edge types (accessibility failure).

### 5. The library loads metadata only and filters locally

The library consumes the discovery result (title, description, tags, language, validation state, modified order) and never asks the canvas to load a graph until a flow is selected. Search filters the bounded metadata list locally; a larger project can use a bounded host search later without changing the contract. Recent flows are stored per workspace with a small cap. The empty state contains the install/update skill action and documentation link supplied by the fourth change.

Alternatives considered: parsing every flow for rich cards (defeats lazy discovery) and server-side search for a metadata list (unnecessary).

### 6. The inspector is sectioned and lazy by action

The inspector renders only sections with content: overview, evidence, responsibilities, inputs/outputs, business rules, error handling, source reference and related paths. Selecting a node updates the inspector from the current snapshot with no I/O. **View Source Code** is the only action that requests a source body. Source rendering reuses the existing highlighted source component or a small extracted `SourceView`; the same component serves Open in Editor, Copy Code and Code Flow handoff. Related paths come from loaded edges only.

Alternatives considered: loading all node details on selection (slow and violates progressive disclosure) and a tabbed inspector copied from Code Flow (the reference design uses a single readable column; tabs can be added later if content grows).

### 7. Navigation state is explicit and cycle-safe

The UI keeps a selected occurrence ID, breadcrumb path from the engine, and back/forward stacks. Following a transition pushes history; selecting a cycle occurrence selects the existing node without unbounded history growth. Collapsing a parent remaps selection to the nearest visible ancestor. A viewport is stored per flow/subflow context and restored when the same stable context is revisited.

Alternatives considered: relying on browser history (not aligned with graph context) and a single selection without history (loses the required back/forward behavior).

### 8. Update notifications patch the snapshot and preserve context

The host sends a validated snapshot with a revision and stale marker. The reducer applies newer revisions idempotently and ignores older ones. Stable IDs drive selection and viewport restoration. An invalid update leaves the last snapshot visible with a stale banner, the diagnostic and **Retry**. **Refresh References** re-checks source states; **Update Flow Instructions** copies the skill update request instead of invoking a model.

Alternatives considered: full remount on change (loses context) and optimistic rendering of invalid content (misrepresents stale data as current).

### 9. Accessibility and safe rendering are part of the component contract

Every icon has an accessible label or adjacent text. All controls are buttons or links with names and visible focus. React Flow is paired with a keyboard-accessible node list so node selection and expansion do not require a pointer. Descriptions render as escaped text or a restricted Markdown renderer; no raw HTML. Motion is limited to selection and focus transitions and respects `prefers-reduced-motion`.

Alternatives considered: pointer-only canvas (fails keyboard requirement) and `dangerouslySetInnerHTML` for descriptions (security violation).

### 10. Stable test hooks are added now; full evidence comes later

Components expose stable `data-testid`/ARIA hooks for the library, flow card, canvas, node shapes, edges, inspector sections, source action, breadcrumbs, history controls and focus/resize actions. Component and reducer tests cover behavior now. The final validation change automates the real webview, captures screenshots and measures performance.

Alternatives considered: adding hooks only during E2E (forces component churn) and treating component tests as visual acceptance (explicitly rejected by the feature requirements).

## Risks / Trade-offs

- **Dagre layout can jump when a subflow expands** → keep existing positions and place new nodes in the available space; test viewport preservation and avoid continuous layout.
- **Custom node shapes can hurt contrast in High Contrast** → use theme tokens, explicit borders and text labels; add theme tests and visual checks later.
- **React Flow accessibility is incomplete by itself** → pair it with a keyboard list and test keyboard-only selection/expansion.
- **Inspector content can become too tall** → keep sections collapsible and hide empty ones; preserve scroll position per node.
- **Source reader reuse may require refactoring** → extract a small presentational component only if direct reuse would couple business-flow state to Code Flow state.
- **Narrow layouts can hide essential actions** → collapse to a canvas-first layout with drawers and test reduced widths.

## Migration Plan

No persisted data changes beyond an additive layout preference key. The area is behind the existing product switch and does not alter Code Flow sessions. If the area is removed or unavailable, existing product areas continue to work.

## Open Questions

None. The canvas library, three-region layout, inspector interaction model and source/Code Flow handoff are fixed for the final validation change.
