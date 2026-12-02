# Proposal

## Why

OpenSpec projects accumulate long Markdown specifications, proposals, designs and task lists. Reading them sequentially in an editor makes business rules hard to locate, hides the relationship between requirements and scenarios, and makes human review of AI-generated specs slow and error-prone. iKanban already visualizes work as a board; adding a semantic OpenSpec explorer turns the same local files into a navigable, reviewable product-documentation experience without moving the source of truth.

## What Changes

- Add a read-only **OpenSpec Explorer** area to the existing iKanban webview, reachable from a new `OpenSpec` navigation option and from a dedicated VS Code command.
- Discover the workspace `openspec/` layout locally: current specifications, active changes, archived changes, optional artifacts and `config.yaml`, including nested capability folders and multiple workspace roots.
- Parse Markdown with an AST-based parser and build semantic models for capabilities, requirements, scenarios, changes, artifacts, delta operations, task groups and source references. Never execute or rewrite source documents.
- Present a three-region experience: compact toolbar with search/filters, a resizable semantic tree, and an independently scrolling details panel with breadcrumbs, status indicators, requirement cards, scenario blocks and `Open Source File`.
- Support capability overviews, structured/document/focus reading modes, active-change dashboards with Overview/Proposal/Specifications/Design/Tasks tabs, and a neutral archived-changes group.
- Compare a modified requirement's current specification with the proposed delta, highlighting added, removed and changed text and scenarios when correspondence is unambiguous.
- Add local human-review state per requirement and scenario (`Not Reviewed`, `Reviewed`, `Needs Revision`) with notes, progress, pending-item navigation, filters and content-hash invalidation, persisted under `.ikanban` and never mixed into OpenSpec files.
- Recompute only affected models on debounced filesystem changes while preserving selection, expansion, tab, filters, reading position and review state where possible.
- Add protocol messages, a filesystem watcher for `openspec/**`, path-containment and sanitization rules, parser diagnostics, caching and incremental loading for large projects.
- Update tests and documentation. This release remains exploration-only: no spec generation, no delta application, no archive/restore, no source-document editing, no command execution and no Kanban card generation.

## Capabilities

### New Capabilities

- `openspec-discovery`: detect and scan the local OpenSpec workspace, classify specifications, active/archived changes, artifacts and configuration, support multiple roots and partial structures, and refresh incrementally from watcher events without auto-initializing anything.
- `openspec-semantics`: parse Markdown into an AST-backed semantic model of capabilities, requirements, scenarios, proposals, designs, tasks and delta operations; preserve source references and unknown content; report parser diagnostics; compare current and proposed requirements safely.
- `openspec-explorer`: expose the OpenSpec navigation area, semantic tree, details panel, requirement/scenario presentation, change dashboards, reading modes, search/filters, archived history, source-file actions and all empty/error states with theme-aware, accessible UI.
- `openspec-review`: persist local review state and notes for requirements and scenarios, compute review progress, invalidate stale reviews by semantic content hash and keep review status independent from implementation status.

### Modified Capabilities

- `vscode-integration`: register the OpenSpec command, extend the typed webview protocol and panel lifecycle for both product areas, watch `openspec/**` with debounce, open source files at a line, and keep workspace selection, trust and disposal rules consistent with the board.
- `kanban-ui`: add the shared product-area navigation between Board and OpenSpec so the existing board remains available and its state is preserved when switching areas.

## Impact

- **Extension host**: new OpenSpec discovery, parser, comparison, review repository, service, watcher, diagnostics and message-router branches; `extension.ts` and `session.ts` gain an OpenSpec session alongside the board session.
- **Webview**: the React root gains a product-area shell and a new explorer feature tree (components, state, utilities, styles) while the existing board components stay in place.
- **Protocol**: new request and push message types for snapshot loading, selection payloads, review mutations, source opening and debounced refresh; runtime schemas remain authoritative.
- **Storage**: new derived/review data under `.ikanban/` (for example `.ikanban/openspec-review/`); OpenSpec documents remain read-only and authoritative. No migration of existing boards.
- **Dependencies**: one lightweight Markdown AST stack (for example `unified` + `remark-parse` + `remark-gfm`), justified by line-aware semantic parsing; no remote service or AI dependency.
- **Tests**: unit coverage for discovery, parsing, delta classification, tree building, comparison, search/filter, progress and review persistence; integration coverage for real OpenSpec trees, protocol, watcher refresh and workspace isolation; UI coverage for tree, tabs, comparison, review actions, filters, focus mode, resizing and themes.
- **Docs**: README, CHANGELOG and the bundled agent skill gain the Explorer workflow and the read-only/review boundary.
