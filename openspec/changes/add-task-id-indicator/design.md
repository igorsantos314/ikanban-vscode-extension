# Design

## Context

See `proposal.md` for motivation and `specs/kanban-ui/spec.md` for the behavior contract. Both identifiers already reach the webview: `TaskView.id` and `ColumnView.id` are unchanged stable values, so this change is display-only. The relevant components are `TaskCard`/`TaskCardContent` (also used by the drag overlay), the column header in `BoardColumn` (and its `ColumnOverlay`), and the metadata strip in `TaskDialog`, plus `styles.css`.

## Goals / Non-Goals

**Goals:**

- One reusable formatting rule for the short task ID so the card, tests and any later surface agree.
- Keep the identifiers visually quiet and non-interactive, while keeping the full values available to assistive technology and the dialog copy action.
- Show the ID as soon as the task exists, including when the dialog created it through autosave.
- Cover the presentation with component tests and one board-level integration assertion.

**Non-Goals:**

- No changes to `Task`/`Column`, YAML, the host protocol, pagination, indexing or ID generation.
- No new filtering, searching or "copy as prompt" feature; only the visible identifiers and the dialog copy of the task ID.
- No column ID copy action and no column ID editing.

## Decisions

### Short ID helper

Add `src/webview/formatTaskId.ts` exporting `shortTaskId(id: string): string`, returning the first 8 characters (or the whole value when shorter). Rationale: avoids scattered slicing, makes the format testable and gives one place to change it. Alternative considered: inline `task.id.slice(0, 8)`; rejected because three surfaces and tests would duplicate the rule.

### Card identity line

`TaskCardContent` renders a `<span className="task-card-id" title={task.id} aria-label={`Task ID ${task.id}`}>{shortTaskId(task.id)}</span>` immediately before the title in both the expanded and compact branches. It is a `span`, not a button or input, so click, `Enter` and drag continue to be handled by the existing `<article>`. Because `TaskCardContent` is shared, the drag overlay shows the same ID for free. The full UUID stays in `title` and the accessible name; the visible text stays short.

### Column identity label

`BoardColumn` and `ColumnOverlay` add a `<code className="column-id" title={column.id}>` after the title and before the count pill. It uses the persisted ID verbatim. CSS keeps the title shrinking and the ID truncating with `text-overflow: ellipsis; max-width` so the dot, count and actions are never pushed out. `column-identity` already has `min-width: 0`, which supports this.

### Dialog ID metadata and copy

The existing `<dl className="dialog-metadata">` gains an "ID" item, shown only when `currentTask` exists. The value is a `<code className="dialog-task-id">` plus a small copy button and a polite status message. `applyTask` already sets `currentTask` after the first autosave, so the ID appears without closing the dialog. The ID is not added to `TaskDialogPayload`, `signatureOf`, or `signatureOfTask`, so it is never submitted or used to decide whether the draft changed.

Copy prefers `navigator.clipboard.writeText`. If that API is missing or rejects, the handler falls back to selecting the ID text so the user can copy manually, then reports that copy was unavailable. The handler catches all failures so no unhandled rejection escapes the webview. A short timer clears the "Copied" confirmation and is cleaned up on unmount.

### Compact density

Showing the ID changes the compact card from two lines to three (ID, title, metadata). The delta replaces the old "Two-line compact card" requirement with "Compact card presentation" and updates "Card density preference"; the implementation adds one flex child above the title and keeps the existing compact meta line intact.

### Styling

Add muted, tabular/monospace styles for `.task-card-id`, `.column-id` and `.dialog-task-id` using the existing `--ikanban-muted`/theme tokens. `.task-card-id` is a small single line; `.column-id` truncates; `.dialog-task-id` wraps with `overflow-wrap: anywhere` and allows text selection (`user-select: text`) because the dialog is not a drag surface.

## Risks / Trade-offs

- **Compact cards grow** → Accept the extra line as requested; keep it single-line and small so it does not dominate the card.
- **Short IDs can collide** → The visible form is only an indicator; the full UUID remains in the tooltip, accessible name, dialog and file name, so a collision cannot cause a wrong task to be referenced from the dialog.
- **Clipboard blocked inside a webview** → The fallback selects the full ID and the user can copy manually; no data changes and no unhandled error.
- **UUID wrapping in the dialog** → Allow `overflow-wrap: anywhere` and a full-width metadata item so the metadata strip does not overflow narrow dialogs.
- **Extra focusable control** → The copy button is a real button with an accessible name; the ID text itself is not focusable, so the dialog's tab order only gains one stop.

## Migration Plan

No data or protocol migration. Ship the webview changes and styles; existing tasks and columns immediately show their identifiers. Rollback is a normal revert and loses no data. README and the installed skill note that the identifiers are now visible.

## Open Questions

None.
