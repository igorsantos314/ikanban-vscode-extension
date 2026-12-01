---
name: ikanban
description: Manage the local iKanban board stored as YAML under .ikanban. Use when creating, editing, moving, reordering, completing or deleting iKanban tasks by reading and writing files directly.
---

# iKanban board skill

This skill is a file-based contract. Any agent that can read and write workspace files can use it; it does not require a specific provider, an MCP server or network access. The human can also use the VS Code interface, but direct edits must follow the rules below so the board stays valid.

## Before you edit

1. Find the workspace folder that contains `.ikanban/board.yaml`.
2. Read `.ikanban/board.yaml` and use only the columns listed there.
3. Read the target task file immediately before changing it.
4. Preserve fields you do not recognise and never rewrite unrelated files.
5. Never add a `status` or `columnId` field. Column membership comes only from the directory.
6. Ask for explicit confirmation before deleting tasks or content, or when the target column is ambiguous.
7. Validate after the change, for example with the VS Code command `iKanban: Validate Board` or by checking the Problems panel.

## OpenSpec Explorer

iKanban also provides a read-only OpenSpec Explorer. Use it to read and review `openspec/` without treating the Markdown as board data.

- Open it with the `OpenSpec` option in the iKanban webview or `iKanban: Open OpenSpec Explorer`.
- The Explorer reads `openspec/specs`, active and archived `openspec/changes`, delta specs and `config.yaml`. It never creates, edits, moves, archives or applies OpenSpec documents.
- The tree groups Specifications, Active Changes, Archived Changes and Project Configuration. Requirements show their scenarios; active changes expose Overview, Proposal, Specifications, Design and Tasks.
- Scenario steps should be read as `GIVEN`/`WHEN`/`THEN`/`AND`/`BUT` when present. The Explorer preserves the original text and unknown sections; it does not summarize or invent requirements.
- Human review state is local to iKanban and stored in `.ikanban/.openspec-review/reviews.json`. It is separate from the OpenSpec files and is not official OpenSpec approval, implementation completion or test evidence.
- Review states are `Not Reviewed`, `Reviewed` and `Needs Revision`. When a reviewed element's semantic content changes, the Explorer marks it `Content Updated` and keeps earlier notes as previous-version notes.
- Comparing a modified requirement is read-only. If the original requirement is missing or ambiguous, report the warning instead of guessing.
- Do not edit OpenSpec source files from this workflow and do not convert changes into Kanban cards automatically.

## Storage layout

```text
.ikanban/
  board.yaml
  backlog/
    column.yaml
    550e8400-e29b-41d4-a716-446655440000.yaml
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

- `.ikanban/board.yaml` is the board configuration.
- Every column has its own directory and a `column.yaml`.
- Every task is one `<task-id>.yaml` file inside its column directory.
- A task belongs to the column whose directory contains its file.
- Task IDs must be unique across the whole board.
- Checklists and checklist items are embedded in the task file, not stored separately.
- `.ikanban/.index/` is a derived, git-ignored pagination index. Never treat it as task data and never edit it by hand; if it is stale or deleted, the extension rebuilds it from the task files.

## Default columns and workflow

A newly initialized board creates these columns, in this order:

| Column ID | Title | Purpose |
|---|---|---|
| `backlog` | Backlog | Captured work that is not ready to start. This is the default destination for new tasks. |
| `to-do` | To Do | Refined work that is ready to be implemented. |
| `in-progress` | In Progress | Work actively being implemented. |
| `tests` | Tests | The task's automated tests are written, updated and run here. |
| `review` | Review | The implementation summary is recorded and the change is reviewed here. |
| `done` | Done | The work is accepted and complete. |

Use this sequence as the normal task lifecycle: `backlog` → `to-do` → `in-progress` → `tests` → `review` → `done`. Existing boards may have different columns, so always read `board.yaml` first and never invent a missing column.

A task only reaches `review` after its implementation and tests are complete, and only reaches `done` after the review summary exists.

## Tests column

Move a task to `tests` after the implementation is in place and before `review`. In this column the agent must add or update the automated tests for the task, not just describe them. A task in `tests` covers at least:

### Unit tests

- Pure functions, domain rules, validation, position and timestamp helpers, state reducers and any logic that can run in isolation.
- Replace external dependencies with fakes or mocks at the ports (repositories, clocks, ID generators, file system).
- Cover the success path, relevant edge cases and failure paths.

### Integration tests

- Every entry point of the application: controllers, use cases, routes and handlers, view models and presenters, commands, HTTP/IPC/message handlers, schedulers and any other inbound adapter.
- Assert input validation, the calls made to the domain and use cases, error translation, response/serialization shape and the persistence calls that result.
- Use the real application and domain code with in-memory or fake repositories/adapters; do not test only the mock. Repository tests should exercise the real file/YAML layer against a temporary directory whenever feasible.

### End-to-end tests

- Simulate the complete application behaviour from the initial input to the outermost persistence boundary, for example: initialize board → create task → move it through columns → update it → delete it, or create → save → reload.
- Compose the real UI/route/command, use case, domain and repository code, and mock only persistence at the very end of the application (in-memory repository/adapter or fake file system), so the whole flow is exercised.
- Cover the main success path and at least one critical failure or validation path.

### Test rules

- Reuse the project's test runner, helpers and conventions; do not introduce a new test framework.
- Keep tests deterministic and independent: no network, no shared state between tests, and fixed clocks/IDs when needed.
- Run the relevant suite before reporting success and record the exact command and result in the task.
- Do not move the task to `review` while required tests are missing or failing. If a test cannot be written or run, record the blocker in the task description and keep the task in `tests`.

## Review column

Move a task to `review` only when the implementation is complete and the tests pass. In `review`, the agent must leave a review summary that is clear and direct, stating what was done.

1. Read the task file and keep its existing description content.
2. Append or replace a `## What was done` section in `description` with short, specific bullets:
   - what changed and where (modules, files, commands or screens);
   - the behaviour delivered and any decisions that matter for review;
   - the tests added and the command(s) run, with their result;
   - configuration, migration or compatibility notes;
   - known limitations or follow-up work, if any.
3. Avoid vague statements such as "implemented the feature" or "fixed things". Name the files, behaviour and evidence.
4. Update `updatedAt` and move the file to the `review` column.
5. Move it to `done` only after the review summary is present and the reviewer accepts it.

Example description after a review move:

```markdown
## What was done
- Added `BoardService.moveTask` validation for missing source and target columns in `src/application/boardService.ts`.
- Added unit tests for the happy path, duplicate IDs and invalid target in `src/application/boardService.test.ts`.
- Added integration tests for the board message router in `src/vscode/messageRouter.test.ts`.
- Added an end-to-end test that initializes a board, creates a task and moves it to `done` with an in-memory repository.
- Ran `npm run test:unit`: 214 passed.
```

## Board document

```yaml
version: 1
name: "My Project"
columns:
  - backlog
  - to-do
  - in-progress
  - tests
  - review
  - done
```

- `version` must be `1`.
- `name` must be non-empty.
- `columns` is the visual order and must list every existing column exactly once.
- Column IDs contain lowercase letters, digits and hyphens and match their directory names.
- Do not edit `board.yaml` unless the user explicitly asks for a board or column change.

## Column document

```yaml
id: backlog
title: Backlog
color: "#64748b"
```

The `id` must match the directory name. `color` is a six-digit hexadecimal value. Do not invent a new column directory for a task; use a column already present in `board.yaml`.

## Task document

```yaml
id: "550e8400-e29b-41d4-a716-446655440000"
title: "Implement authentication"
description: ""
tags: []
priority: medium
position: 1024
checklists: []
createdAt: "2026-11-18T10:00:00.000Z"
updatedAt: "2026-11-18T10:00:00.000Z"
```

### Required fields and rules

| Field | Rule |
|---|---|
| `id` | Lowercase UUID, also the file name. Never reuse an ID. |
| `title` | Non-empty after trimming. |
| `description` | Optional string. Empty is valid and multiline text is preserved literally. |
| `tags` | Array containing only `issue`, `feat`, `chore` and `spec`, without duplicates, in the canonical order `issue`, `feat`, `chore`, `spec`. |
| `priority` | Exactly `low`, `medium` or `high`. |
| `position` | Non-negative integer used to order tasks inside the column. A new task must be placed before the current first task: use the greatest non-negative integer below the current minimum, or `1024` when the column is empty. If the minimum is `0`, rebalance the column to `1024`, `2048`, `3072`... with the new task first. Keep spaced positions when moving or reordering existing tasks. |
| `checklists` | Array of checklists; each has a UUID `id`, non-empty `title`, non-negative integer `position` and an `items` array. |
| checklist item | UUID `id`, non-empty `text`, boolean `completed` and non-negative integer `position`. |
| `dueAt` | Optional ISO 8601 UTC instant with both date and time, for example `2026-11-25T14:30:00.000Z`. Omit the key when there is no deadline; never write a date without a time or a null placeholder. |
| `createdAt` | ISO 8601 UTC instant, unchanged for the whole life of the task. |
| `updatedAt` | ISO 8601 UTC instant, refreshed on every successful change. |

Timestamp format: `YYYY-MM-DDTHH:MM:SS.sssZ`, for example `2026-11-18T10:00:00.000Z`. The extension accepts 1–3 fractional digits but always writes milliseconds. Never use a local time or omit the `Z`.

There is no `status` field and no `columnId` field in a task document.

## Operations

### Create a task

The default destination is usually `backlog`, but use whichever existing column the user requested.

1. Read `board.yaml` and confirm the target column directory exists.
2. Generate a UUID (version 4) for the task.
3. Set `createdAt` and `updatedAt` to the same current UTC timestamp.
4. Read the tasks already in the target column. Set `position` to the greatest non-negative integer below the current minimum, or `1024` when the column is empty. If the current minimum is `0`, rebalance the column to `1024`, `2048`, `3072`... with the new task first, update `updatedAt` on every existing task whose position changes, and preserve their relative order.
5. Write the file as `.ikanban/<column-id>/<task-id>.yaml` with the full schema above.
6. Use `priority: medium`, `description: ""`, `tags: []` and `checklists: []` unless the user provided other values.
7. Set `dueAt` only when the user requested a deadline, using one ISO 8601 UTC instant with date and time. Omit the key when there is no deadline.

```yaml
id: "550e8400-e29b-41d4-a716-446655440000"
title: "Write the release notes"
description: ""
tags: [spec]
priority: medium
position: 1024
checklists: []
createdAt: "2026-11-18T10:00:00.000Z"
updatedAt: "2026-11-18T10:00:00.000Z"
```

The example position applies to an empty target column; for a non-empty column, use the position immediately below its current minimum.

The VS Code command `iKanban: Create New Task` provides the same quick creation flow with prompts. Use it when the user wants a new task without specifying every field.

### Update a task

1. Locate the task file by its ID and read its current content.
2. Change only the fields the user requested.
3. Preserve `id`, `createdAt`, column membership, `position` and unknown fields unless the request explicitly moves or reorders the task.
4. Preserve `dueAt` when the deadline did not change. Replace it with one valid UTC instant when the user requested a new deadline, or remove the key when the user explicitly cleared the deadline.
5. Set `updatedAt` to the current UTC timestamp.
6. Write the same file back and validate.

### Move a task (change column / status)

1. Locate the task file and note its source column.
2. Confirm the target column exists in `board.yaml` and is different from the source.
3. Read the target column and choose a position: after the current maximum (`max + 1024`), or between neighbours when the user requested a specific place.
4. Set `updatedAt` to the current UTC timestamp and keep every other field, including `createdAt` and `dueAt`.
5. Write `.ikanban/<target-column>/<task-id>.yaml` and remove the source file. Prefer a single rename/move when the environment supports it.
6. Never overwrite an existing target file. If both copies exist afterwards, stop and report the problem instead of deleting data.

Typical flow: `backlog` → `to-do` → `in-progress` → `tests` → `review` → `done`, but always use the column IDs present in `board.yaml`; never assume only these columns exist. When moving to `tests`, make sure the required tests are actually written in that column. When moving to `review`, record the `## What was done` summary described above.

### Reorder inside a column

1. Read the column's tasks and sort by `position`.
2. Prefer a midpoint between the new neighbours when an integer gap exists.
3. If there is no gap, reassign positions in `1024` increments for that column, preserving the requested order.
4. Set `updatedAt` on every task whose position changed.
5. Never reorder or rewrite tasks in another column.

### Change checklist content

- Add checklists and items with new UUIDs and positions (`max + 1024`).
- Toggling an item changes only `completed` and the task's `updatedAt`.
- Preserve item text, order and unknown fields.
- Delete checklist content only when the user explicitly asks.

### Remove a task

1. Confirm the target task with the user when the request is ambiguous.
2. Delete only the matching `.ikanban/<column>/<task-id>.yaml` file.
3. Do not delete `board.yaml`, column files, or sibling tasks.

## Validation checklist

Before reporting success, confirm:

- The YAML parses and has no duplicate keys.
- The file name matches `id`.
- `createdAt` and `updatedAt` use the UTC format above.
- A new task has `createdAt == updatedAt`.
- A new task is ordered before every pre-existing task in its column; if a rebalance was required, existing positions were updated and their `updatedAt` refreshed.
- Every modification changed `updatedAt` and left `createdAt` intact.
- Tags and priority are supported values.
- A `dueAt`, when present, is one valid ISO 8601 UTC instant with both date and time; otherwise the key is absent.
- Task, checklist and checklist-item IDs are unique.
- Positions are non-negative integers and ordering matches the request.
- The task is in exactly one column directory.
- Before a task moves to `review`, required unit, integration and end-to-end tests exist, run successfully and are mentioned in the description.
- A task in `review` or `done` has a clear `## What was done` summary in `description`.
- No unrelated files changed.

If validation fails, restore the previous content or report the problem; never leave a half-valid task in place.
