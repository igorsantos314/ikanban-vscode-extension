# Tasks

## 1. Duplicate OpenSpec tasks

- [x] 1.1 Add a regression fixture with the reported `move-database-package-to-api` task list and assert that parsing it yields the 30 frozen source tasks with each source line present once; verify with a new case in `src/infrastructure/openspec/semantics.test.ts`.
- [x] 1.2 Add an idempotence test that parses and builds the same change twice through `buildOpenSpecProject` and asserts the task count and group contents do not grow; verify with `src/infrastructure/openspec/project.test.ts`.
- [x] 1.3 Guard `parseTasksDocument` against duplicate source lines and use a stable source identity (path + line) for task rendering; verify the new test passes and that a fixture with identical text on two different lines still reports two tasks.
- [x] 1.4 Add an Explorer test that renders the Tasks tab and then re-sends/refreshes the same change, asserting the number of rendered task rows stays equal to the source count; verify with `src/webview/openspec/OpenSpecExplorer.test.tsx` or an extracted `TasksView` test.

## 2. Versioned view state

- [x] 2.1 Create `src/webview/viewState.ts` with a versioned schema (`version`, `workspaceKey`, `area`, board scroll, explorer state), validation, a size cap and debounced save/load helpers; verify with `src/webview/viewState.test.ts` for valid, malformed, oversized, old-version and foreign-workspace values.
- [x] 2.2 Add the workspace key next to the existing `data-area` attribute in `src/vscode/webviewHtml.ts` and read it in the webview entry; verify with `src/vscode/webviewHtml.test.ts` and an `App` test that a different key does not restore old state.
- [x] 2.3 Add a state adapter that uses `vscode.getState`/`setState` when available and an in-memory fallback otherwise, without breaking unit tests; verify with adapter tests and `npm run check:types`.

## 3. Board position restoration

- [x] 3.1 Implement `useScrollRestoration` for a keyed scroll container, saving `scrollTop`/`scrollLeft` on scroll and restoring with `requestAnimationFrame` plus clamping; verify with a jsdom test that saves, remounts and restores the offset and ignores an out-of-range value.
- [x] 3.2 Wire scroll restoration to the board's horizontal scroller and to each `.column-scroll`, keyed by column ID; verify with an `App` test that remounts the webview and restores the saved offsets.
- [x] 3.3 Persist and restore the Board area's valid loaded pages/cursors alongside scroll, discarding cursors whose `tasksRevision` no longer matches; verify with a `boardState` or `App` test that unchanged revisions restore loaded tasks and changed revisions reset only that column.
- [x] 3.4 Merge the active product area into the versioned view state while keeping the existing `localStorage` preference behavior; verify with `areaPersistence` and `App` tests that a saved area is restored and an invalid value falls back to Board.

## 4. OpenSpec Explorer position restoration

- [x] 4.1 Persist and restore `selectedKey`, `expanded`, active tab, reading mode, split percent and tree/details scroll offsets; verify with an `OpenSpecExplorer` test that remounts the explorer and restores selection, expansion, tab, mode and scroll.
- [x] 4.2 Validate a restored selection against the loaded project and fall back to the project overview when it no longer exists; verify with a test that removes the saved element and expects the overview without errors.
- [x] 4.3 Ensure an `openspec/updated` refresh replaces the index and selected element without clearing `expanded`, tab, mode, split or scroll; verify with a test that refreshes the same index and checks the state is unchanged.

## 5. Host lifecycle and refresh

- [x] 5.1 Set `retainContextWhenHidden: true` for the iKanban panel, extracting the panel options if needed so the value is testable; verify with an Extension Host or unit test asserting the created panel options.
- [x] 5.2 Make the visibility refresh non-resetting: skip the snapshot push when the host fingerprint is unchanged and keep loaded pages when the column revision is unchanged; verify with `panelOptions.test.ts` fingerprint tests and the `boardState` unchanged-revision test.
- [x] 5.3 Ensure a workspace change disposes the old panel and does not restore state saved for the previous workspace; verify with the `shouldReusePanel` unit test and the view-state foreign-workspace rejection test.

## 6. Documentation and final verification

- [x] 6.1 Update `README.md` and `CHANGELOG.md` to document that the board and OpenSpec Explorer keep their position across VS Code tabs and reloads; verify the text mentions the behavior and the storage is UI-only.
- [x] 6.2 Run `npm run check` and fix any type, lint or unit-test failure; record the result in the change.
- [x] 6.3 Run `npm run test:integration` and record the panel lifecycle and position results.
- [x] 6.4 Verify the position behavior end to end through the automated remount tests: `App.test.tsx` restores column and horizontal scroll, the Explorer tests restore selection/tab/mode/split, and the Extension Host suite confirms the panel lifecycle; note that a human VS Code UI smoke check is still recommended.
- [x] 6.5 Run `openspec validate fix-duplicate-tasks-and-board-position --strict` and confirm it is valid.
