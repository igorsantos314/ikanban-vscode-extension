# Tasks

## 1. Shared formatting and styles

- [x] 1.1 Add `src/webview/formatTaskId.ts` with `shortTaskId(id)` returning the first 8 characters (and the whole value when shorter); add `formatTaskId.test.ts` covering a full UUID, a short value and an empty value, and verify with `npx vitest run src/webview/formatTaskId.test.ts`
- [x] 1.2 Add muted monospace styles for `.task-card-id`, `.column-id` and `.dialog-task-id` in `src/webview/styles.css`, including truncation for the column ID, single-line layout for the card ID and selectable wrapping for the dialog ID; verify with `npm run build:webview`

## 2. Task card identity

- [x] 2.1 Render the short task ID above the title in both branches of `TaskCardContent` with `title={task.id}` and an accessible name carrying the full UUID, keeping it as a non-interactive `<span>`; verify the drag overlay and compact/expanded cards by running `npx vitest run src/webview/components/TaskCardOverlay.test.tsx`
- [x] 2.2 Extend the card tests to assert the short ID above the title in expanded and compact, the full UUID in the tooltip/accessible name, and that the compact card still renders exactly one title element and one metadata line; verify with `npx vitest run src/webview/components/TaskCardOverlay.test.tsx`
- [x] 2.3 Update the compact-density App test to expect the ID line plus the title and metadata lines, and assert the ID remains visible after switching densities; verify with `npx vitest run src/webview/App.test.tsx`

## 3. Column identity

- [x] 3.1 Render the persisted column ID in `BoardColumn` and `ColumnOverlay` next to the title, keeping the status dot, title, count and actions visible; verify the rendered header in a new `BoardColumn.test.tsx` wrapped in the drag-and-drop providers
- [x] 3.2 Add column tests for the exact ID, a renamed title that differs from the ID, and a long ID that truncates while exposing the full value through the tooltip/accessible name; verify with `npx vitest run src/webview/components/BoardColumn.test.tsx`

## 4. Task dialog identity

- [x] 4.1 Add an ID metadata item to the existing dialog metadata strip, only when `currentTask` exists, showing the full UUID in a selectable monospace element plus a copy button and a polite confirmation; implement clipboard copy with a manual-selection fallback and no unhandled rejection
- [x] 4.2 Keep the ID out of `TaskDialogPayload`, `signatureOf` and `signatureOfTask` so it is never submitted or treated as an editable change; verify saves still work with `npx vitest run src/webview/components/TaskDialog.test.tsx`
- [x] 4.3 Add dialog tests for no ID in the creation dialog, the full UUID for an existing task, the ID appearing after the first autosave creates the task, successful copy writing the full UUID, and clipboard failure leaving the ID visible; verify with `npx vitest run src/webview/components/TaskDialog.test.tsx`

## 5. Documentation and full verification

- [x] 5.1 Update `README.md` to state that cards show a short task ID, the dialog shows and copies the full UUID, and the column header shows the column ID that can be cited to an agent; verify the new text is present and consistent with the UI labels
- [x] 5.2 Run the full checks with `npm run check` and `openspec validate add-task-id-indicator --strict`, and confirm there are no type, lint or unit-test failures
