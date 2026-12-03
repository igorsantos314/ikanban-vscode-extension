# iKanban

iKanban is a local Kanban board for Visual Studio Code. It stores every column and task as readable YAML inside a `.ikanban` directory, so a board can be committed to Git, reviewed in a pull request, edited by hand, or copied to another machine without a server, account or database. It is AI-ready: a portable `SKILL.md` contract lets a local LLM or coding assistant understand the board rules and manage tasks, and the text-first workflow pairs naturally with spec-driven development.

A standalone English landing page lives in [`web/`](web/index.html).

## Features

- Kanban columns with titles, colors, drag-and-drop header ordering and full task counts.
- New tasks appear at the top of their column, whether created from the board dialog or the Command Palette.
- One YAML file per task, with titles, descriptions, priorities, visual tags, nested checklists, optional deadlines and creation/update timestamps.
- Drag-and-drop task moves between columns and reordering within a column, plus keyboard move controls.
- Per-column lazy loading with a 20-task first page, infinite scroll and a **Load more** fallback, backed by a derived, self-repairing index.
- A reusable create/edit task dialog with click-to-edit fields, debounced autosave, validation, conflict reload, discard confirmation, checklist editing, read-only creation/last-updated timestamps and a copyable full task ID.
- A discreet short task ID on every card and the persisted column ID in each column header, so a column and task can be cited precisely to an agent.
- A Command Palette action that creates a task from a column and title prompt and opens the board.
- A portable agent skill that lets a local LLM or coding assistant install the board contract and create, update, move, reorder and remove tasks directly.
- A local-first Code Flow Explorer for Dart, TypeScript, TSX, JavaScript and JSX that follows direct calls on demand, shows complete source, finds candidate implementations and projects the loaded graph as a tree or graph.
- A workflow that fits spec-driven development: explicit specs and reviewable YAML cards make low-cost models more predictable while keeping human review in the loop.
- Validation of YAML syntax, document schemas and cross-file relationships, published to the VS Code Problems panel.
- External file-change detection with debounced refresh and optimistic revision checks to prevent silently overwriting manual edits.
- A refined board and task dialog with layered surfaces, colored priority badges, neutral tag chips, compact metadata and consistent hover/focus states.
- Theme-aware React interface built with Vite and Tailwind CSS.
- No network access, authentication, cloud storage, SQLite or database. The agent skill is a local Markdown contract, not a runtime AI integration or MCP server.

## Requirements

- VS Code 1.147 or newer.
- A trusted workspace folder. iKanban refuses to write board files in Restricted Mode.
- Local or remote workspace filesystem providers that support reading, writing, deleting, creating directories and renaming files through `vscode.workspace.fs`.

## Installation and development setup

```bash
npm install
npm run build
```

To run the extension from source:

1. Open this repository in VS Code.
2. Press `F5` (Run Extension). The pre-launch task builds both the Extension Host code and the webview.
3. In the Extension Development Host, open a workspace folder.
4. Run **iKanban: Initialize Board** from the Command Palette.

For continuous Extension Host compilation use `npm run watch`; rebuild the webview with `npm run build:webview` after UI changes. The webview does not hot-reload.

## Commands

| Command | Description |
|---|---|
| `iKanban: Initialize Board` | Creates `.ikanban` with `board.yaml` and the default **Backlog**, **To Do**, **In Progress**, **Tests**, **Review** and **Done** columns. Idempotent and never overwrites an existing board. |
| `iKanban: Open Board` | Opens or reveals the board panel and refreshes it from disk. Shows an initialization state when no board exists. |
| `iKanban: Open OpenSpec Explorer` | Opens or reveals the shared iKanban panel in the OpenSpec area, or switches to it through the `OpenSpec` navigation option. |
| `iKanban: Explore Code Flow` | Resolves the function or method at the cursor, opens the shared iKanban panel in the Code Flow area and loads only its direct calls. Available for Dart, TypeScript, TSX, JavaScript and JSX editors. |
| `iKanban: Open Code Flow Explorer` | Opens or reveals the shared panel in the Code Flow area without an entry symbol, so a supported symbol can be searched explicitly. |
| `iKanban: Show Code Flow Diagnostics` | Writes the active Code Flow session summary, request counts, cache sizes and latest error to the iKanban output channel. |
| `iKanban: Create New Task` | Prompts for an existing column and a title, creates the task at the top of that column with default fields (medium priority, no tags or checklists) and opens the board so details can be added in the task dialog. |
| `iKanban: Validate Board` | Reloads the board, publishes diagnostics and reports an issue summary. |
| `iKanban: Refresh Board` | Reloads the board and updates the open panel. |
| `iKanban: Install AI Skill` | Installs the portable agent skill at `.agents/skills/ikanban/SKILL.md` and adds a managed pointer to `AGENTS.md`. |

In a multi-root workspace, iKanban asks which workspace folder to use and stores that choice in workspace state, so later commands reuse it. Initialization always asks again so the board is created in the intended folder.

## Activity Bar

After installation, iKanban adds an entry to the VS Code Activity Bar. The home view is a launcher and status panel: it shows whether the selected workspace has a board and whether the AI skill is installed, current or outdated, and it never opens the board automatically.

The actions follow that state:

- **Open board** and **Validate board** appear when `.ikanban/board.yaml` exists.
- **Initialize board** appears only when the board does not exist and the workspace is trusted.
- **Install AI skill** appears when the skill is missing and the workspace is trusted; **Update AI skill** appears when the bundled skill differs from the installed one.
- **Refresh** re-reads the state; in a multi-root workspace with no remembered folder, **Select workspace folder** chooses the folder first.

The board itself remains an editor panel; the Activity Bar position (left or right) follows your VS Code layout settings, and iKanban does not move it.

## AI agents, local LLMs and the skill

iKanban is AI-ready without tying you to a hosted service. It ships a portable, provider-neutral agent skill. It is a plain `SKILL.md` contract that any local LLM or coding assistant with workspace file access can read and follow directly; it does not require an MCP server, a network service, a specific model or an API key.

Install it in the selected workspace with **iKanban: Install AI Skill** (`ikanban.installAgentSkill`). The command writes:

```text
.agents/skills/ikanban/SKILL.md   # the portable skill
AGENTS.md                         # managed pointer block for agents
```

`AGENTS.md` is created when missing. If it already exists, only the delimited iKanban block is added or replaced, so the rest of the project instructions are preserved. Running the command again is safe and refreshes the skill without duplicating the block.

The Activity Bar home view compares the installed skill with the skill bundled in the current extension. It offers **Update AI skill** when they differ, for example after an extension update. Nothing is overwritten automatically: the refresh happens only when you activate the action, and the managed `AGENTS.md` block is updated while all other content is preserved.

Agents that discover `AGENTS.md` or `.agents/skills/` can then use the skill directly to:

- create a task at the top of the backlog or any existing column;
- update a task while preserving its ID and creation date;
- move a task through `Backlog` → `To Do` → `In Progress` → `Tests` → `Review` → `Done`;
- in `Tests`, write and run the required unit, integration and end-to-end tests, mocking persistence only at the end of the flow;
- in `Review`, record a clear `## What was done` summary of the implementation, tests run and remaining risks;
- reorder tasks within a column;
- add, complete or remove checklist items;
- delete a task.

The skill documents the `.ikanban` layout, the full task schema, UUID rules, ISO 8601 UTC timestamps, position spacing, supported tags and the safety rules for direct edits. In particular, an agent must set `createdAt` and `updatedAt` when creating a task, keep `createdAt` unchanged afterwards, refresh `updatedAt` on every successful change or move, never add a status field, use only columns from `board.yaml` and validate the result. The extension's file watcher and Problems panel still report invalid external edits.

The same skill file is useful to humans who want to edit the board by hand or write their own automation. See [Board storage format](#board-storage-format) for the exact YAML shape.

## OpenSpec Explorer

iKanban can also read an OpenSpec project from the selected workspace without modifying it. The `OpenSpec` navigation option in the iKanban webview and the `iKanban: Open OpenSpec Explorer` command open the same panel in a semantic documentation view.

The Explorer discovers `openspec/specs`, active changes, archived changes and `config.yaml` locally. It builds a tree of capabilities, requirements, scenarios, proposals, designs, delta specs and tasks; the details panel shows requirement cards, GIVEN/WHEN/THEN scenario steps, change dashboards, task progress and requirement comparisons. Structured, Document and Focus reading modes are available, and `Open Source File` opens the original Markdown at the selected element.

All OpenSpec documents remain read-only and authoritative. The Explorer never creates, edits, archives or applies a change. Human review state such as `Reviewed`, `Needs Revision`, notes and `Content Updated` is stored separately in `.ikanban/.openspec-review/reviews.json`; it never changes source Markdown and is not OpenSpec approval or proof that implementation or tests are complete. Review records are scoped to the selected workspace, and an untrusted workspace cannot write them. The Explorer works offline and does not require an AI service.

## Code Flow Explorer

The Code Flow Explorer is a read-only navigation aid for Dart, TypeScript, TSX, JavaScript and JSX. Put the cursor on a function or method, run `iKanban: Explore Code Flow` from the Command Palette or the editor context menu, and the shared iKanban panel opens in the Code Flow area with that symbol as the root. The root's direct calls are loaded immediately; every other node is expanded only when you ask for it. If the cursor is on a call site or inside a method body, iKanban uses document symbols to resolve the enclosing function or method before retrying the call hierarchy.

The workspace uses three resizable panes: Project and Symbols, Flow Explorer, and Source Reader. The Source Reader shows the complete function with owner, path, signature, language, line numbers and syntax highlighting, and provider-reported call sites are selectable in the source. The Dependencies tab exposes direct calls, candidates and owner context with an explicit completeness caveat. **Reading** pins up to ten functions into a continuous reading stack; **Focus** hides the project and flow panes while keeping breadcrumbs and essential navigation. The graph provides zoom, fit, reset, center-selected, branch-focus and a keyboard-accessible node selector.

The **Files** section lists workspace folders and loads directories only when expanded. It hides `.git`, `node_modules`, `.dart_tool`, build, dist, coverage and cache directories, respects workspace excludes, offers file-name search with explicit limits, and never follows symbolic links. The **Symbols** section requests document symbols for the selected file, shows the semantic hierarchy, previews complete source and offers Explore Calls, Explore From Here, Find Callers, Find References and Open in Editor. Browsing a file does not destroy the active flow; starting a flow remains an explicit action. In a multi-root workspace the active project can be selected explicitly.

Provider handles are preserved instead of reconstructed. When a concrete implementation is discovered through the implementation provider, Code Flow prepares a real call-hierarchy item at that declaration before expanding it; a candidate that cannot be prepared is shown as location-only or unresolved, and its source remains readable. Symbol identity includes the workspace, document, kind, declaration selection range and qualified name, so same-named methods and multi-workspace paths remain distinct. Re-expanding a stale node replaces its direct children instead of merging old and new calls.

A standalone sample is included at `samples/dart_flow_demo`. Open that folder as the VS Code workspace, install the Dart extension/SDK, open `lib/payment_cubit.dart`, place the cursor on `registerPayment` or inside its body, and run Explore Code Flow. The sample README documents the expected `PaymentCubit → UseCase → Repository → Implementation → DAO` path, the second repository candidate, the shared function, recursion, callbacks and the generated-file filter. The sample was verified with `dart analyze` (`No issues found!`).

The **Tree** view is the default and shows symbol type, owner, state, call count and circular references. The **Graph** view projects the same already-loaded data with a left-to-right layout, zoom, pan and fit controls; switching views does not call the Dart language provider again. Selecting a node loads its complete declaration and body with real line numbers and Dart syntax highlighting. The **Calls** tab lists the calls already loaded and their call sites, and the **Implementations** tab queries candidate implementations on demand. A candidate is explicitly labeled as a candidate, not as the runtime-active implementation. Manual bindings stay in the current session.

The explorer uses only public VS Code language-provider commands already served by the Dart extension or by the built-in TypeScript/JavaScript language features. It does not start another analysis server, build an index, run project code, modify files, call an AI service or send source anywhere. Provider unavailability, empty responses, unsupported operations, stale ranges, timeouts and graph limits are shown explicitly; when a complete source range cannot be resolved safely, use **Open in Editor** instead of expecting guessed code.

Language is detected from the document `languageId` first, with extension mapping (`.ts`, `.mts`, `.cts`, `.tsx`, `.js`, `.mjs`, `.cjs`, `.jsx`) as a fallback. TypeScript, TSX, JavaScript and JSX share one adapter and use the existing TypeScript language features. `node_modules` is external, TypeScript library paths are SDK code, and generated/declaration suffixes are configurable through `ikanban.codeFlow.typescriptGeneratedSuffixes`. JavaScript calls that cannot be statically resolved remain explicitly unresolved; JSX references, callback registration and Fastify route registration are not converted into direct calls.

Expansion is lazy and bounded: one active session, 300 unique nodes, 1,000 edges, 500 visible occurrences, depth 20, 50 calls per batch, two concurrent provider requests, a 20-request queue, 100 expansion-cache entries, 50 source-cache entries and a 15-second logical query timeout. Filters for workspace, external packages, Dart/Flutter SDK and generated files only project loaded data; they do not trigger a full re-analysis. Generated suffixes default to `.g.dart`, `.freezed.dart`, `.mocks.dart` and `.config.dart` and can be changed through `ikanban.codeFlow.generatedSuffixes`. Closing the panel, changing workspace or starting a new flow disposes the session, caches, timers and listeners.

The Graph view and Dart highlighting are bundled with `@xyflow/react` (MIT), `@dagrejs/dagre` (MIT) and `highlight.js` (BSD-3-Clause). Everything runs locally in the webview; no runtime network request is made for these features. The current webview bundle is approximately 711 kB before gzip (226 kB gzip) and 81 kB of CSS (14 kB gzip), including the existing board, OpenSpec and Code Flow surfaces.

Dart provider behavior varies with the Dart SDK and extension versions. The proof-of-concept suite in `src/test/codeflow.test.ts` runs against the real Dart extension installed into the isolated `.vscode-test/extensions` directory and compares results with the hand-authored `src/test/fixtures/workspace/dart-flow/EXPECTED.md`. If the extension is unavailable, the suite reports the scenarios as BLOCKED rather than pretending success. The run used VS Code 1.149.0 and Dart extension 3.148.0.

The TypeScript/JavaScript suite runs against VS Code's built-in language features using the `ts-fastify`, `react-ts` and `js-modules` fixtures, with hand-authored expectations in each fixture's `EXPECTED.md`. The observed run covered a controller → use case → repository → data source flow, a real repository implementation expansion, a React event handler, CommonJS call exploration and an intentionally unresolved dynamic call. Provider limitations are recorded rather than hidden.

Code Flow emits bounded structured diagnostic events (request, completion, failure, timeout, cache, cycle, source and render completion) to the iKanban output channel. Events include trace, session, generation and result metadata but never source text. `iKanban: Show Code Flow Diagnostics` prints the current node, edge, occurrence, request and cache summary.

The last active iKanban area is remembered in webview local storage. If the webview is hidden and recreated, it returns to Board, OpenSpec or Code Flow instead of forcing Board. Explicit commands still win: `iKanban: Open Board` opens Board and remembers it, `iKanban: Open OpenSpec Explorer` opens OpenSpec, and the Code Flow commands open Code Flow. The Code Flow graph/session itself is not persisted; after a recreation, the Code Flow area opens in its symbol-search state.

## Spec-Driven Development

iKanban works well as the visible execution layer of a spec-driven development (SDD) workflow. Specs and tasks define intent and acceptance criteria; the board turns that plan into reviewable YAML cards; the implementation follows with explicit scope.

- Clear specs and small tasks reduce ambiguity before code changes and give the board a traceable plan.
- Every spec change and card move is a text diff, so reviews stay concrete and can be committed or reverted with Git.
- Structured task lists require less prompt context, which makes low-cost models practical. For example, a model such as **DeepSeek V4.1 Flash 1017** can follow structured specs and task lists to manage the board while a human keeps review and approval in the loop.
- The extension does not generate specifications or run an SDD engine itself; it provides the persistent, Git-friendly board that the workflow writes to.

## Using the board

### Columns

Use **+ Add column** to create a column. The column ID is derived from the title by removing accents, lowercasing and replacing other character runs with hyphens (up to 64 characters, falling back to `column`), and the column directory uses that ID permanently. The column header shows that persisted ID next to the title, so you can cite the exact column to an agent. Renaming a column changes only its title and color; it never renames the directory or changes task IDs. Drag the column header to reorder columns; an overlay follows the pointer, the board previews the new order, and the move is persisted only on drop. A failed reorder restores the previous order. The rest of the column remains reserved for dragging tasks. A focused header can be moved with `Alt+←/→`. Use the header actions to edit the title/color or delete the column.

A column can only be deleted when it contains no task files. The final remaining column cannot be deleted. Both cases produce an explanatory message.

### Tasks

Use **+ Add task** in a column, or click anywhere on an existing card to edit it. A newly created task is inserted at the top of its column, before the existing tasks. Every column also displays its task count. A click opens the task; dragging anywhere on the card moves it. After a drag, the click is suppressed, so opening and moving do not conflict. Keyboard users can focus a card and press `Enter` to open it, `Alt+←/→` to move it between columns, or `Alt+↑/↓` to reorder it within its column.

Drag-and-drop shows the card following the pointer, previews the target column and insertion point before you release it, reserves the space at the drop position and animates the card into place. The move is persisted only when you drop; a failed move restores the previous order and shows an error.

Every card shows the first 8 characters of its task UUID above the title; hover it or use a screen reader to get the full ID. Use the **Expanded** / **Compact** control in the toolbar to switch card density. **Expanded** shows the description, tag labels, checklist bar, deadline and last-updated time. **Compact** is three lines: the short task ID, the title and one metadata line with priority icon, checklist count, tag icons and deadline. The choice is stored in the webview local storage, keyed by workspace name, and restored when the board is reopened.

### Large columns and pagination

Columns load 20 tasks at a time. Scroll to the bottom of a column to load the next page, or use the **Load more** action for keyboard navigation. The column header count always shows the full number of tasks, even when only part of the column is loaded. A failure keeps the loaded cards and offers Retry. An external task-file change resets only the affected column, while a change to `board.yaml` or a `column.yaml` refreshes the board configuration.

The extension keeps a derived index at `.ikanban/.index/<column-id>.json` so it can order and page through task files without reading every YAML. This index is derived data: deleting it is safe, it is git-ignored, and it is rebuilt from task files whenever it is missing or stale. Task YAML remains the only source of truth. The index stores task IDs, positions and file metadata, never task content.

When the index is current, opening or refreshing the board reads and validates only the loaded pages. Rebuilding a stale index re-reads that column, and **iKanban: Validate Board** scans the whole board and publishes complete diagnostics.

### Deadlines

A task can have an optional deadline with date and time. In the task dialog, fill the masked **DD/MM/AAAA** and **HH:MM** fields; separators are inserted automatically and the form moves from the date to the time field when the date is complete. Both fields are required when a deadline is set, and **Clear deadline** removes it. The card shows the deadline in your local timezone and marks an overdue deadline with text in expanded density and with an accessible label in compact density.

### Task dialog and autosave

When an existing task is open, the metadata strip shows its full UUID with a **Copy** action, so the exact task ID can be pasted into an agent prompt. The ID appears only after the task exists, including immediately after the first autosave of a new task. Text fields start read-only. Click a field (or focus it and press `Enter`/`Space`) to enable editing; it stays editable until the dialog closes. Newly added checklist and checklist-item text fields start editable. Changes save automatically: text is debounced shortly after typing stops, while column, priority, tag, deadline and checklist changes are saved immediately. The dialog states this at the top and shows saving, saved, failed or conflict status.

For a new task, the text fields start editable and the task is created automatically once the title, column and any deadline or checklist fields are valid; later edits update that task. The creation time never changes, and the last-updated time is refreshed after every successful edit, move, reorder or checklist change.

The footer has only **Delete task** for existing tasks and **Voltar**; a new task shows only **Voltar**. Voltar flushes any pending save before closing. If an autosave conflicts with a newer external version, the local draft stays visible, the conflict is shown and **Reload** replaces the draft with the persisted task. Other save failures keep the draft and show the error. If Voltar is used while a failed or conflicting draft remains unsaved, the dialog asks before discarding it.

Deleting a task is available from the task dialog and asks for confirmation. The confirmation appears above the task details, which stay visible and inactive until you cancel or confirm. A successful delete removes only that task's YAML file.

### Tags

iKanban supports exactly four tags:

| ID | Label | Icon | Meaning |
|---|---|---|---|
| `issue` | Issue | Bug | Bug or problem |
| `feat` | Feature | Sparkles | New feature |
| `chore` | Chore | Wrench | Maintenance |
| `spec` | Spec | File | Specification |

Tags are stored as canonical identifiers. Expanded cards show an icon and a text label; compact cards show the icon with an accessible label. Color is never the only signal. Unknown or duplicate tags are rejected by validation. Custom tags are intentionally not supported.

### Checklists

A task can contain zero, one or many checklists, and each checklist can contain zero or many items. The task dialog supports adding, renaming and deleting checklists; adding, editing, deleting, completing and uncompleting items; and displays derived progress for each checklist. Existing checklist titles and item texts follow the same click-to-edit behavior as other text fields, while newly added ones start editable. Progress is never stored as a counter; it is always computed from item state.

All checklist changes are saved atomically with the task update. A failed save leaves the original YAML file unchanged.

## Board storage format

All board data lives inside the selected workspace folder:

```text
.ikanban/
  board.yaml
  .index/                 # derived pagination index, created on demand
    backlog.json
  backlog/
    column.yaml
    <task-uuid>.yaml
  to-do/
    column.yaml
  in-progress/
    column.yaml
  tests/
    column.yaml
  review/
    column.yaml
  done/
    column.yaml
```

Task membership comes from the directory containing the task file. There is no separate `status` field. The `.index/` directory is derived data and is ignored by Git.

### `board.yaml`

```yaml
version: 1
name: My Project
columns:
  - backlog
  - to-do
  - in-progress
  - tests
  - review
  - done
```

- `version` must be `1`. Other versions are reported explicitly and are not rewritten.
- `name` is required and must not be blank.
- `columns` is the visual order and must contain every column exactly once.
- Every referenced ID must have a matching directory with a valid `column.yaml`.

### `column.yaml`

```yaml
id: backlog
title: Backlog
color: "#64748b"
```

- `id` must match the directory name and use lowercase letters, digits and hyphens, starting with a letter or digit.
- `color` must be a six-digit hexadecimal value.
- Renaming the title does not rename the directory.

### Task YAML

Every task is a separate file named `<task-uuid>.yaml` inside its column directory:

```yaml
id: "550e8400-e29b-41d4-a716-446655440000"
title: Implement user authentication
description: |
  Implement authentication using Google.

  Include error handling and session validation.
tags:
  - feat
  - spec
priority: high
position: 1024
checklists:
  - id: "650e8400-e29b-41d4-a716-446655440001"
    title: Implementation
    position: 1024
    items:
      - id: "750e8400-e29b-41d4-a716-446655440002"
        text: Create login screen
        completed: true
        position: 1024
      - id: "750e8400-e29b-41d4-a716-446655440003"
        text: Integrate authentication provider
        completed: false
        position: 2048
dueAt: "2026-11-25T14:30:00.000Z"
createdAt: "2026-11-18T10:00:00.000Z"
updatedAt: "2026-11-18T10:00:00.000Z"
```

Rules for manual editing:

- `id` must be a UUID and must match the file name.
- `title` is required and must not be blank.
- `description` is optional; an empty string is valid.
- `tags` is required and may be empty. It lists supported identifiers without duplicates, in canonical order `issue`, `feat`, `chore`, `spec`.
- `priority` is `low`, `medium` or `high`.
- `position` is a non-negative integer. Lower positions appear first, with ties ordered by task ID. An empty column starts at `1024`; iKanban prepends new tasks with the next lower integer and rebalances only the affected column when the first task already has position `0`. Moving or reordering an existing task uses spaced positions, with a column-local rebalance when a gap is exhausted.
- `checklists` is required and may be empty. Each checklist has a UUID `id`, a required `title`, a non-negative `position` and an `items` array. Each item has a UUID `id`, required `text`, a boolean `completed` and a non-negative `position`.
- `dueAt` is optional. When present it must be one ISO 8601 UTC timestamp with both date and time, for example `2026-11-25T14:30:00.000Z`. Omit the key when there is no deadline; do not write `null` or a date-only value.
- `createdAt` and `updatedAt` are required ISO 8601 UTC timestamps. iKanban writes milliseconds, for example `2026-11-18T10:00:00.000Z`. `createdAt` never changes; `updatedAt` is refreshed after every successful change.
- Checklist IDs and checklist item IDs must be UUIDs and must be unique in their scope.
- Unknown top-level fields are preserved. Comments outside the fields being rewritten are preserved; comments inside a replaced array or mapping, such as the `checklists` array, can be lost.

## Validation and diagnostics

A full validation checks every discovered YAML file in two stages:

1. **Syntax**: duplicate mapping keys, invalid indentation, malformed arrays/mappings, unclosed strings, multiple YAML documents and excessive alias expansion are rejected. Parser diagnostics include line and column information when available.
2. **Schema and semantics**: required fields, types, priorities, tags, colors, IDs, timestamps, deadlines, positions, schema version, unsafe column identifiers, nested duplicate IDs, column references, missing `column.yaml`, directory/ID mismatches, unreferenced directories, duplicate task IDs across files and task filename/ID mismatches.

Invalid files are never repaired, deleted or overwritten automatically. Valid tasks remain available when another task is invalid. Diagnostics appear in the Problems panel with the `iKanban` source; the board header shows a validation status and a list of issues that can open the affected file.

Errors shown in the interface are concise and actionable. Technical details and stack traces are written to the **iKanban** output channel only.

## Reliability and external edits

- All filesystem access goes through `vscode.workspace.fs`, including remote workspaces.
- Writes validate the document, use a temporary file and rename where supported, fall back to a direct write, and use UTF-8.
- Each task/column has a content revision. Saving a stale dialog fails with a conflict message instead of overwriting external changes.
- A filesystem watcher observes `.ikanban/**/*.yaml`, debounces bursts, ignores the extension's own writes and refreshes the panel and diagnostics.
- Moves and column deletion use ordered writes and rollback where possible. iKanban does not claim database-style transactions across multiple YAML files.

## Testing

```bash
npm run test:unit          # domain, YAML, persistence, protocol, React tests
npm run test:integration   # real VS Code extension host tests
npm run test               # both
npm run check              # type checks + lint + unit tests
npm run build:release      # clean + check + integration + VSIX package + web download
```

The unit suite includes real-file persistence tests against temporary directories, YAML round-trips for accents, emoji, CJK, quotes, reserved-looking words, multiline and HTML-like text, and React Testing Library tests for the board, task dialog, tags, checklists, validation panel and accessible modal behavior. The extension suite runs a real VS Code Extension Host against a fixture workspace and verifies initialization, commands, diagnostics and an end-to-end column/task/checklist/move/reload/delete flow.

On a headless Linux machine, run the extension tests with `xvfb-run -a npm run test:integration`.

## Build and package

```bash
npm run check:types
npm run lint
npm run build
npm run package
```

`npm run build` compiles the Extension Host to `out/` and the webview to `dist/webview/assets/index.js` and `index.css`. `npm run package` builds and produces a `.vsix` with `vsce`. The package includes `out/**` and `dist/**` and excludes sources, tests, OpenSpec files and source maps.

`npm run release` (or `npm run build:release`) runs the local release pipeline: clean, type checks, lint, unit tests, integration tests and packaging. It prints the version, VSIX path, size and SHA256 at the end; the artifact is created in the repository root as `ikanban-<version>.vsix`. The same step publishes the download for the landing page: it copies the VSIX and a `.sha256` checksum to `web/downloads/`, writes `web/release.json` and updates the release block in `web/index.html` with the version, file size, direct download link and SHA256.

## Known limitations

- Board renaming is not implemented; edit `board.yaml` manually.
- Only the four supported tags exist. There is no custom tag management.
- Task descriptions are rendered as plain text. Markdown is not rendered and HTML is never interpreted.
- Column reordering starts only from the column header; dragging in the column body always moves tasks.
- Drag-and-drop uses a pointer sensor and keyboard shortcuts (`Alt+Arrow`); cards have no separate drag handle or visible move buttons.
- There is no DOM virtualization. Pagination limits the initial render to 20 tasks per column, but a column where many pages have been loaded can still become heavy.
- Multi-file operations are best-effort and can leave a valid intermediate state if the filesystem fails mid-operation. Failed moves and column deletions roll back where possible.
- The webview has no hot reload; rebuild it after changing React or CSS files.
- A future schema version is rejected explicitly; there is no migration path in this version.

## License

MIT. See [LICENSE](LICENSE).
