# Changelog

## Unreleased

- Keep the iKanban webview alive while it is hidden behind another editor tab, so the board and OpenSpec Explorer no longer reset to the top on return.
- Persist a compact, versioned UI view state for the active workspace: active area, board scroll and valid loaded pages, OpenSpec selection, expanded tree, tab, reading mode and split position.
- Skip a visibility refresh when the board snapshot did not change, avoiding a position reset on every reveal.
- Make OpenSpec task presentation idempotent: each source task renders once through load and refresh, and tasks that repeat after a refresh no longer grow the list.
- Added regression tests for task idempotence, view-state validation, scroll restoration, page restoration and panel lifecycle options.

## 0.7.0

- Removed Code Flow Explorer from the extension: commands, editor menu, settings, panel area, protocol messages, providers, watchers, webview components, tests, fixtures and Code Flow-only dependencies.
- Removed the planned Business Flow Explorer from the active application scope; it was never implemented at runtime.
- Preserved the complete Code Flow and Business Flow specification history, flow examples, reports, evidence and Dart sample in `flows-and-specs/`. The archive is excluded from the VSIX.
- Reduced the product navigation and persisted area model to `Board` and `OpenSpec`; a stored legacy `codeFlow` value falls back to `Board`.
- Removed Code Flow-only UI automation, benchmark and report scripts and dependencies.
- The extension now focuses on the Kanban board, OpenSpec Explorer and the board agent skill.

## 0.6.0

- Added the Code Flow reading workspace: three resizable panes, complete Source Reader, interactive call sites, Dependencies view, pinned Reading Mode, Focus Mode, graph navigation controls, breadcrumbs and responsive layout.
- Added the Code Flow project explorer: workspace selection, lazy directory tree, exclusions, file search, document symbols, source preview, recent entry points and explicit symbol actions.
- Added path containment validation, directory caching, file-search limits and symbol/reference/caller limits to the project explorer.
- Added incoming-call and reference provider operations for Dart and TypeScript/JavaScript.
- Added TypeScript, TSX, JavaScript and JSX support to Code Flow Explorer through a shared language-provider registry and VS Code's built-in language features. Language is detected from the document `languageId`, with extension fallback.
- Added explicit provider outcomes (success, empty, partial, unsupported, unavailable, ambiguous, error, timeout, stale) so empty results are no longer confused with unsupported capabilities.
- Added language-aware classification, generated-file settings, source highlighting and per-language cache invalidation.
- Added `ts-fastify`, `react-ts` and `js-modules` fixtures with hand-authored expectations and real Extension Host coverage for controller → use case → repository → data source, React handlers, CommonJS calls, JavaScript arrow functions and intentionally unresolved dynamic calls.
- `npm run release` (and `npm run build:release`) now publishes the packaged VSIX to `web/downloads/`, writes a `.sha256` checksum, updates `web/release.json` and injects a direct download link plus SHA256 integrity block into the landing page installation section.
- The landing page now documents the OpenSpec Explorer, the six default columns and direct VSIX download with checksum verification.
- Added the OpenSpec Explorer: a read-only, semantic view of `openspec/` with capability and requirement trees, scenario reading blocks, active and archived change dashboards, delta comparisons, task progress and Structured, Document and Focus modes.
- Added local human-review state for OpenSpec requirements and scenarios under `.ikanban/.openspec-review/reviews.json`, including notes, review progress, `Needs Revision`, content-hash invalidation and `Content Updated` indicators.
- Added `ikanban.openSpecExplorer`, the `Board` / `OpenSpec` product navigation, OpenSpec protocol messages, debounced `openspec/**` refresh, path-containment checks and tests for parsing, discovery, comparison, protocol and review persistence.
- New boards now start with **Backlog**, **To Do**, **In Progress**, **Tests**, **Review** and **Done** columns, and the initialization tests and OpenSpec specs follow the new defaults.
- Updated the bundled AI skill and README with the default workflow: tasks move through implementation, write and run unit, integration and end-to-end tests in `Tests` (mocking persistence only at the end of the flow), then record a clear `## What was done` summary in `Review`.
- Added a standalone English landing page under `web/` with a product tour, AI/local LLM workflow, SDD benefits and installation paths, linking the GitHub repository and the author's LinkedIn.
- Updated the extension and README description to call iKanban a "local Kanban" board and to highlight the AI-ready `SKILL.md` workflow and spec-driven development, including low-cost models such as DeepSeek V4.1 Flash 1017.
- Fixed a drag-and-drop crash where moving several cards between columns, especially near a column or card boundary, could make React throw "Maximum update depth exceeded" and close the board. Drag-over previews are now coalesced to one commit per animation frame, and dropping a card still uses the latest previewed target.

## 0.3.1

- Marketplace metadata for the first public release: added a 256x256 PNG icon, a `galleryBanner`, and explicit `repository`, `homepage` and `bugs` entries so the listing links resolve to the source.
- Stopped shipping type declarations, dependency READMEs and dependency changelogs in the VSIX, keeping only the files the extension needs at runtime.
- No functional changes.

## 0.3.0

- New tasks are now inserted at the top of their column instead of the end, with a column-local rebalance when the first task is already at position `0`.
- Updated the agent skill and documentation to prepend new tasks and describe the new position rules.
- Fixed board refresh races by serializing board loads with mutations and rejecting stale page responses.
- Fixed TypeScript matcher typings for `@testing-library/jest-dom` with Vitest 5.
- Redefined compact cards as exactly two lines: title plus priority, checklist count, tag icons and deadline.
- Added an optional task deadline with masked `DD/MM/AAAA` and `HH:MM` fields, stored as one ISO 8601 UTC `dueAt` timestamp and shown in local time.
- Made the whole card clickable to open and draggable to move, removing the drag handle and per-card arrow/delete buttons.
- Added keyboard shortcuts: `Enter` opens a card; `Alt+Arrow` moves it between columns or positions.
- Added header drag-and-drop for reordering columns, with column preview, overlay and `Alt+Arrow` keyboard reordering; removed the column arrow buttons.
- Stacked the delete confirmation above the task details dialog, keeping details visible and inert until the delete is confirmed.
- Added click-to-edit text fields, debounced autosave for task and checklist changes, a visible save-status label, Delete/Voltar-only actions and conflict reload.
- Added concurrency coverage for simultaneous task updates, checklist changes and external board-file edits.
- Added per-column lazy pagination with a first page of 20 tasks, infinite scroll and a Load more fallback.
- Added a derived, self-repairing `.ikanban/.index/` to page task files by `(position, taskId)` without reading every YAML.
- Added `task/page`, per-column revisions, reset on external changes, and full-board validation separate from first-page validation.
- Added `npm run build:release` to clean, type-check, lint, run unit/integration tests and package the VSIX with a SHA256 summary.
- Installed the AI skill at `.agents/skills/ikanban/SKILL.md` and linked it from `AGENTS.md`.
- Moved task deletion into the task dialog with the existing confirmation flow.
- Added icons and distinct colors to the dialog Save/Create, Cancel and Delete actions.

## 0.1.1

- Turned the Activity Bar home view into a state-aware launcher: it no longer opens the board automatically, offers Initialize only when the board is missing, and shows board and AI skill status.
- Added explicit Install/Update AI skill actions based on comparing the workspace skill with the bundled skill, including after extension updates.
- Added expanded and compact task-card densities with a persisted workspace preference.
- Added distinct priority icons, tag icons in compact mode and a Trello-like checklist progress bar.
- Added a drag overlay, cross-column insertion preview, reserved drop space and a drop animation for smoother task moves.

## 0.1.0

- Refined the board and task dialog with layered surfaces, quieter borders, colored priority badges, neutral tag chips, compact metadata and a shared visual system.
- Added a portable, provider-neutral agent skill and the `iKanban: Install AI Skill` command that installs `.agents/skills/ikanban/SKILL.md` and a managed `AGENTS.md` pointer.
- Added the `iKanban: Create New Task` command with title and column prompts.
- Added read-only creation and last-updated timestamps to the task dialog, with regression coverage for every mutation path.
- Added an iKanban Activity Bar entry whose home view redirects to the board screen, with Open, Initialize and Validate actions as a fallback.
- Raised the minimum supported VS Code version to 1.147 and aligned the type definitions with that baseline.
- Added the local-first iKanban board stored as YAML in `.ikanban`.
- Added idempotent initialization with Backlog, In Progress and Done columns.
- Added column CRUD, ordering and guarded deletion.
- Added task CRUD with independent YAML files, priorities, visual tags and nested checklists.
- Added drag-and-drop movement and deterministic spaced ordering.
- Added two-stage YAML syntax and schema validation with VS Code diagnostics.
- Added external file watching, debounced refresh and revision conflict detection.
- Added the React, Vite and Tailwind webview interface with an accessible task dialog.
- Added unit, real-filesystem, component and VS Code Extension Host test suites.
