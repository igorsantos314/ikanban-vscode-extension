# Tasks

## 1. Dependencies and shared contracts

- [x] 1.1 Add the `markdown-it` host dependency and its types, configure `html: false`, `linkify: false` and `typographer: false`, and verify `npm run build:extension` succeeds.
- [x] 1.2 Create `src/shared/openspec.ts` with the project, tree, element, block, diagnostic, diff and review DTOs; verify `npm run check:types` passes.
- [x] 1.3 Extend `src/shared/protocol.ts` with `openspec/load`, `openspec/element`, `openspec/compare`, `openspec/review/load`, `openspec/review/update` and the `openspec/updated` push message; verify protocol unit tests reject malformed payloads and accept valid ones.
- [x] 1.4 Add display-name and stable-element-key helpers for kebab-case paths, requirement titles and scenario titles; verify unit tests cover duplicates, Unicode and empty names.

## 2. Markdown and semantic parser

- [x] 2.1 Implement the `markdown-it` adapter that converts tokens into a sanitized `MarkdownNode` tree with line ranges and without raw HTML; verify unit tests cover headings, paragraphs, lists, tables, links, emphasis, inline code and fenced code.
- [x] 2.2 Verify fenced code blocks cannot create headings or sections, and add a fixture test for a `#` line inside a code fence.
- [x] 2.3 Implement capability parsing (`name`, path, purpose, requirements, scenarios and counts); verify tests cover a normal capability, a requirement without scenarios and duplicate requirement titles.
- [x] 2.4 Implement scenario parsing with ordered GIVEN/WHEN/THEN/AND/BUT steps and free-form fallback; verify tests cover aligned step data, multiple AND steps, missing titles and scenarios without keywords.
- [x] 2.5 Implement proposal and design section parsing with recognized sections plus generic unknown sections; verify tests preserve order, content, alternatives and unknown headings.
- [x] 2.6 Implement `tasks.md` checklist parsing into groups, tasks and nested subtasks with real completion counts; verify tests cover mixed checked/unchecked items and nesting.
- [x] 2.7 Implement delta classification for ADDED, MODIFIED, REMOVED and RENAMED requirements, including explicit FROM/TO renames; verify tests cover each operation and confirm deltas never alter current specs.
- [x] 2.8 Implement parser diagnostics with path, message and line, and a fallback that preserves unparsed content; verify one malformed fixture does not prevent parsing the remaining fixtures.
- [x] 2.9 Implement requirement comparison by exact title, explicit rename and unique normalized title, returning ambiguity or no-match results; verify tests cover modified text, added/removed scenarios, rename and ambiguity.

## 3. Discovery, indexing and refresh

- [x] 3.1 Implement the OpenSpec scanner for `specs/`, active `changes/`, `archive/`, `config.yaml` and custom artifacts using the URI filesystem abstraction; verify tests cover the conventional layout, nested capabilities, empty directories and partial changes.
- [x] 3.2 Enforce path containment and reject traversal or symbolic-link escapes; verify tests attempt outside paths and symlinked entries and confirm no outside file is read.
- [x] 3.3 Implement the in-memory parse cache keyed by path and raw content hash; verify tests reuse an unchanged file and reparse only the changed file.
- [x] 3.4 Build the compact project index with capabilities, changes, searchable element entries, counts, diagnostics and review states; verify serialization tests assert no full document bodies are sent by `openspec/load`.
- [x] 3.5 Implement incremental refresh for created, changed and deleted Markdown files, with a full-rescan fallback for moves between groups; verify tests preserve selection and expansion data after an update and report deleted selections.

## 4. Review persistence and progress

- [x] 4.1 Implement the versioned `.ikanban/.openspec-review/reviews.json` store with serialized writes, temp-file plus rename and workspace isolation; verify unit tests cover read, write, malformed data and two workspace keys.
- [x] 4.2 Implement stable review record identity and semantic content hashing independent of line numbers; verify tests keep reviews for formatting-only changes and invalidate semantic changes.
- [x] 4.3 Implement review state transitions, optional notes and previous-version note retention; verify tests cover `Reviewed`, `Needs Revision`, `Content Updated` and missing elements.
- [x] 4.4 Implement requirement, capability and change review progress, keeping it independent from task progress; verify tests cover a requirement with partially reviewed scenarios and a fully reviewed capability.
- [x] 4.5 Implement trust and storage-error behavior for review writes; verify an untrusted workspace is blocked with no file written and a corrupt store keeps OpenSpec navigation available.

## 5. Application service and protocol integration

- [x] 5.1 Add OpenSpec ports for scanning, parsing, comparison, review storage and clock; verify `npm run check:types` and an in-memory adapter can satisfy them.
- [x] 5.2 Implement `OpenSpecService.loadProject`, `loadElement`, `compare` and `loadReviews`; verify unit and integration tests against a real fixture tree return correct counts, elements, diffs and review data.
- [x] 5.3 Implement `OpenSpecService.updateReview` and `refreshFromPaths`; verify integration tests persist a review, refresh only affected models and preserve unrelated state.
- [x] 5.4 Implement `OpenSpecMessageRouter` with runtime validation, in-flight duplicate protection and structured errors; verify router tests cover valid requests, malformed payloads, unknown types and service failures.
- [x] 5.5 Add a panel-level router that parses once and dispatches OpenSpec messages separately from board messages; verify existing board router tests still pass and OpenSpec requests reach the new service.
- [x] 5.6 Implement `OpenSpecWatcher` for `openspec/**/*.md` and `openspec/config.yaml`, with debounce, affected-path collection and review-write exclusion; verify integration tests observe one push for a burst and no push for a review write.
- [x] 5.7 Wire the OpenSpec session, service, router and watcher into `extension.ts` and `BoardPanel`, including disposal; verify the extension activates and deactivates without leaked watchers or timers.
- [x] 5.8 Register `ikanban.openSpecExplorer` in `package.json` and open/reveal the shared panel in the OpenSpec area; verify the extension test finds the command and one panel after repeated opens.

## 6. Webview shell and navigation

- [x] 6.1 Add `ProductNav` and a shell that switches between Board and OpenSpec while keeping both surfaces mounted and hidden; verify React tests preserve board state and explorer state across switches.
- [x] 6.2 Add OpenSpec client calls for load, element, compare and review, plus subscription to `openspec/updated`; verify API tests handle success, structured errors and stale responses.
- [x] 6.3 Implement the explorer reducer for project state, selection, expansion, tab, reading mode, filters and search; verify reducer tests cover updates that preserve surviving state and clear removed selections.
- [x] 6.4 Implement the explorer toolbar with icon, title, debounced search, filters, expand-all, collapse-all and refresh; verify UI tests cover tooltips, accessible names and settled-query processing.
- [x] 6.5 Implement the resizable tree/details split with drag and keyboard adjustment and independent scrolling; verify UI tests cover initial proportions, minimum widths and preserved details scroll.

## 7. Tree and details presentation

- [x] 7.1 Implement the semantic tree groups, nesting, icons, expansion indicators and friendly kebab-case labels with original identifiers in tooltips; verify UI tests cover Specifications, Active Changes, Archived Changes and Project Configuration.
- [x] 7.2 Implement tree selection so only the details panel updates, and keyboard navigation with arrows, Enter and Space; verify UI tests assert tree expansion is unchanged after selection and focus is visible.
- [x] 7.3 Implement the capability overview with purpose, identifier, counts, review progress, related changes and requirement cards; verify UI tests cover expand/collapse and expand-all.
- [x] 7.4 Implement requirement reading text with normative-word highlighting and safe block rendering; verify tests assert the original words remain unchanged and HTML is rendered literally.
- [x] 7.5 Implement scenario blocks with sequential labels, aligned GIVEN/WHEN/THEN/AND/BUT columns, soft semantic colors, visible keywords and free-form fallback; verify UI tests cover structured and unstructured scenarios.
- [x] 7.6 Implement the change dashboard header and tabs (Overview, Proposal, Specifications, Design, Tasks) with content-only updates and additional custom artifacts; verify UI tests cover tab switching and absent optional artifacts.
- [x] 7.7 Implement Proposal and Design section readers with recognized sections, capability links, decision emphasis, alternative blocks and unknown-section fallback; verify UI tests cover each case.
- [x] 7.8 Implement delta specification groups with green/amber/red/blue indicators plus text labels for ADDED, MODIFIED, REMOVED and RENAMED; verify UI tests assert no source file changes and both names appear for renames.
- [x] 7.9 Implement read-only Tasks progress, group bars and nested subtasks; verify UI tests assert real checkbox state, percent calculation and that toggling is unavailable.

## 8. Explorer behaviors and states

- [x] 8.1 Implement Structured, Document and Focus reading modes and the `Open Source File` action with a source range; verify UI and integration tests open the expected file and line.
- [x] 8.2 Implement global search over the index with debounce, contextual results, term highlighting and automatic tree expansion; verify search tests cover requirement, scenario, proposal, design and task matches.
- [x] 8.3 Implement all requested filters and a visible clear action; verify UI tests cover active, archived, current, delta-operation, review and parsing-warning filters.
- [x] 8.4 Implement archived changes as an initially collapsed neutral group with metadata and no restore/archive actions; verify UI tests cover collapsed default, expanded details and absent actions.
- [x] 8.5 Implement the no-OpenSpec, no-selection project overview, no-results and structural-warning states; verify UI tests cover all four states and confirm a malformed document does not block other nodes.
- [x] 8.6 Implement the theme-aware visual system, reading typography, spacing scale, status colors paired with labels and narrow-layout behavior; verify UI tests toggle themes and assert status text or icons remain present.
- [x] 8.7 Implement large-tree windowing above a threshold and lazy detail caching; verify a performance test or fixture with at least 1,000 requirements renders only the visible range and keeps search responsive.

## 9. Review UI and comparison

- [x] 9.1 Add review controls to requirement and scenario blocks for Reviewed, Needs Revision, notes and content-updated indicators; verify UI tests persist each action through the client.
- [x] 9.2 Implement review progress in capability and change headers, the pending-element navigation and review filters; verify UI tests cover progress recalculation and next-pending selection.
- [x] 9.3 Implement the `Compare with current specification` action with side-by-side or stacked regions, added/removed/modified text and scenario highlights; verify UI tests cover responsive layout and ambiguous/no-match warnings.

## 10. Documentation and release surface

- [x] 10.1 Document the OpenSpec Explorer, its read-only boundary, review storage and navigation in `README.md`; verify every command, state and storage path in the document matches the implementation.
- [x] 10.2 Add an Unreleased changelog entry describing the explorer, review state and tests; verify the text avoids unsupported claims.
- [x] 10.3 Update the bundled agent skill and installed copy with the OpenSpec Explorer workflow and review/reporting guidance; verify `diff` shows the resource and `.agents` copies match.

## 11. End-to-end verification

- [x] 11.1 Add a unit test matrix covering discovery, every parser family, delta classification, comparison, tree building, search, filters, progress, display names and review persistence; verify `npm run test:unit` passes.
- [x] 11.2 Add integration tests against real temporary OpenSpec trees for reading, partial changes, archived changes, protocol responses and workspace isolation; verify the tests pass through `OpenSpecService` and `OpenSpecMessageRouter`.
- [x] 11.3 Add an end-to-end extension test that opens the shared panel, switches to OpenSpec, expands a capability, opens a scenario, records a review, edits the source externally, confirms `Content Updated`, compares a modified requirement, and switches back to the board; verify with `npm run test:integration`.
- [x] 11.4 Add an end-to-end test that creates, moves to archive and deletes an OpenSpec change in the fixture, verifying the tree refreshes and the selected element has a safe fallback; verify with `npm run test:integration`.
- [x] 11.5 Run `npm run check` and `openspec validate add-openspec-explorer --strict`; verify type checks, lint, unit tests and spec validation all pass before reporting completion.
