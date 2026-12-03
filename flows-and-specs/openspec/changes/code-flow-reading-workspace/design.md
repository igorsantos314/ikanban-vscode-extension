# Design

## Context

See `proposal.md` for motivation. The project explorer change adds a left panel and symbol preview. The source reader currently displays highlighted text with line numbers and a line-level call-site marker. There is no reading stack, focus mode, or graph viewport controls. The engine already exposes call-site ranges, breadcrumbs and a bounded selection history.

## Goals / Non-Goals

**Goals:**

- Make reading complete, navigable and comfortable.
- Keep source as the primary visual element.
- Preserve exploration context across mode, layout and focus changes.
- Add graph controls without changing graph data or issuing provider calls.

**Non-Goals:**

- Editing, executing or minifying source.
- A mini-editor, multi-cursor, diff view or notebook.
- Automatic pin suggestions, AI summaries or generated explanations.
- Cross-project manual bindings (a later acceptance change).

## Decisions

### 1. Three-column grid with explicit layout state

The shell uses CSS grid columns `project | flow | reader`, with a divider component between columns. Layout state is `{ leftWidth, leftCollapsed, centerWidth, readerVisible }`, persisted in webview local storage per workspace. `Reset Layout` restores `22 / 33 / 45` and all panels visible. Dividers support pointer drag and Left/Right arrow keys with bounds. Under a narrow breakpoint (initially 960px), the left panel collapses automatically and the center/reader stack or the reader takes the available width; source keeps a minimum width and wraps only at safe boundaries, while code itself scrolls horizontally.

Focus Mode stores a snapshot of the layout and the reader mode, hides the left and center panels, and gives the reader the full width. Exiting restores the snapshot exactly. The snapshot is session-only; Reset Layout is explicit.

### 2. Reader modes are orthogonal to flow views

`flowView` remains `tree | graph`. A separate `readerMode` is `source | reading`. The center panel shows the flow view; the right panel shows either the complete source of the selected occurrence or the pinned reading stack. This keeps the four exploration modes understandable:

- Project: left panel.
- Tree/Graph: center panel.
- Reading: right panel, with the selected source as the first entry when no pins exist.
- Focus: layout state, not a data mode.

The top bar exposes Tree/Graph, Reading and Focus as distinct controls with `aria-pressed`.

### 3. Source is rendered from ranges and segments, never regenerated

The source service returns text plus start/end lines. The reader builds a line model from the text and associates call-site ranges with line/character coordinates relative to the source start. Call sites are split into non-overlapping segments; each segment is highlighted separately and wrapped in a focusable `<span role="button">` carrying the edge ID. Overlapping or out-of-range call sites are merged or ignored, never guessed.

Clicking a call site opens an inline inspection strip with the destination name, owner, file and actions: **Select**, **Add to Exploration**, **Open in Editor**. Selecting navigates through the existing occurrence; adding loads direct calls only if the origin occurrence is loaded, then selects the target. Unresolved calls offer an explicit resolve action that uses definition navigation once; it never runs for every token.

The reader keeps a stable line-number gutter and independent scroll. Source text is escaped; highlighted HTML comes only from the highlighter.

### 4. Pins are a bounded, source-backed reading stack

`pins: string[]` stores node IDs, maximum 10. Pinning a node fetches its source through the existing source request (and cache) and appends it. The reading stack renders each pin as a labeled unit with qualified name, owner, relative path, line range, language, relationship summary and actions. Relationship summary is derived from the current edges and breadcrumb path, not from invented execution order.

Reorder uses explicit Up/Down buttons (and keyboard), with optional pointer drag later. Remove is explicit. A pin whose source is unavailable still appears with the limitation and Open in Editor. Pins are cleared on a new session unless the user explicitly keeps them; the default is clear to avoid stale cross-flow context. The stack never concatenates functions into one synthetic source file.

### 5. Graph controls use the existing occurrence graph

The graph already projects occurrences (from the foundation change). Add a viewport controller using the React Flow instance: zoom in/out, fit view, reset zoom, center selected and focus selected branch. Focus branch is a derived filter over the loaded occurrences, not a data mutation; clearing focus restores the full graph without provider calls.

Positions are stored per session in a ref keyed by occurrence ID. Dagre runs only for occurrences without a stored position; existing positions are preserved. A manual fit action centers the view. No animation is required; if React Flow animates by default, keep it short and disable it under reduced motion.

### 6. Breadcrumbs and history are occurrence-based and resilient

Breadcrumbs walk parent occurrence links from the selected occurrence, never infer a path from node identity. History stores occurrence IDs. Back/forward skips entries that no longer exist in the current session, then falls back to the nearest retained occurrence or the root. This preserves expanded branches because navigation only changes selection.

### 7. Visual and keyboard rules are encoded in CSS and component contracts

Use existing iKanban variables and add Code Flow-specific variables for panel surfaces, dividers, source gutter, call-site marks and reading cards. Use `:focus-visible` outlines, `prefers-reduced-motion`, `forced-colors` fallbacks and theme-scoped overrides. Relationship kinds get both a textual label and a line style or icon, never color alone. Tree rows use a roving tabindex; reading pins expose reorder/remove buttons; graph nodes are reachable through a companion accessible list.

### 8. Loading and errors remain local

Each panel owns its loading/error state. Expanding a node updates only that row and the details panel; reading a pin updates only that pin; source failure does not clear the graph. A status banner is used for session-level limits and stale analysis, not for every node error.

## Risks / Trade-offs

- **Call-site segmentation can be complex** → restrict to provider ranges, merge overlaps, and test multi-line, Unicode and comment/string cases.
- **Pinned source adds memory** → cap at 10, reuse the source cache, and never pin hidden transitive nodes automatically.
- **Focus restore can lose layout** → snapshot all layout fields before hiding and test enter/exit repeatedly.
- **Graph position preservation can produce gaps** → layout only new nodes and offer Fit to View; do not relayout continuously.
- **Reading stack can duplicate the source reader** → make the selected source the first reading entry only when no pins exist, and keep one source cache.
- **Narrow layouts can hide controls** → collapse panels and keep a single accessible toolbar; test at 640px and 960px.

## Migration Plan

No persisted data changes beyond layout/reader preferences in webview local storage. Existing flow and project state remain. The reader mode defaults to Source. Pins are session-scoped. The new CSS is additive and uses theme variables so existing iKanban areas are unaffected.

## Open Questions

- Whether Reading Mode should keep the selected source as an implicit first entry or require explicit pinning is a UX preference; the default chosen here is explicit pins, with the source reader still available in Source mode.
