# Design

## Context

See `proposal.md` for motivation and `specs/` for behavior. The current extension already has a clean split: domain types, application services, infrastructure adapters, a VS Code integration layer and a React webview. The board panel is a single webview (`BoardPanel`) with a centralized Zod protocol (`src/shared/protocol.ts`), a `MessageRouter` over `BoardService`, and a YAML filesystem store. The webview root (`src/webview/App.tsx`) owns all board state with `boardReducer` and renders two independent surfaces.

Constraints that shape this design:

- The extension host is compiled as Node16 CommonJS (`tsconfig.json`), while the webview is bundled by Vite. Host-side parsing must avoid an ESM-only dependency that needs dynamic import gymnastics.
- The board must keep working unchanged. The explorer is additive and read-only toward `openspec/`.
- `.ikanban/**/*.yaml` is already watched by `BoardWatcher`; new local review data must not be mistaken for a board column or trigger board refresh loops.
- The filesystem abstraction is VS Code URI-based and must also work for supported remote workspace schemes.
- The webview CSP forbids remote scripts and inline HTML injection; all Markdown must be rendered as React nodes.

## Goals / Non-Goals

**Goals:**

- Add a semantic, line-aware OpenSpec explorer beside the board in the same webview.
- Keep parsing, discovery, comparison and persistence in the extension host; keep React free of filesystem access.
- Make the model tolerant of partial and custom OpenSpec structures and preserve unknown Markdown.
- Provide a safe, incremental and testable architecture for large projects.
- Persist human review locally without touching source documents.

**Non-Goals:**

- Applying deltas, generating specs, generating content with AI, editing/archiving source documents or converting changes to Kanban tasks.
- Replacing OpenSpec CLI validation or claiming that parsed content is officially valid.
- A general-purpose Markdown editor or a second source of truth.

## Decisions

### D1. One webview panel with a product-area shell

`App.tsx` becomes a thin shell that owns the active area (`board` or `openSpec`) and mounts both feature surfaces, keeping the inactive one mounted but hidden with the HTML `hidden` attribute. Board state, dialogs, page cursors and scroll position survive a switch; the OpenSpec tree, selection, tab and filters also survive. The OpenSpec pane is not loaded until first activated and is then kept mounted. `ikanban.openSpecExplorer` reveals the same panel and tells the webview to switch areas.

**Alternatives considered:** two editor panels (rejected: duplicates the webview lifecycle, splits commands and loses the "one iKanban surface" promise); remounting on switch (rejected: loses reading and expansion state).

### D2. `markdown-it` token stream as the AST-equivalent parser

Add `markdown-it` (host dependency) with `html: false`, `linkify: false` and `typographer: false`. Its token stream provides nesting, token types and `map` line ranges for headings, paragraphs, lists, checklists, block quotes, tables, links, emphasis, inline code and fenced code. A thin tree builder converts tokens into a small `MarkdownNode` union. The OpenSpec semantic layer runs over this tree, never over raw regexes for headings or sections. Fenced code stays opaque because fenced-code tokens are children of `fence`, so `#` lines inside them cannot become headings.

**Alternatives considered:** `unified` + `remark-parse` (better AST, but ESM-only in current versions and awkward for the CommonJS host); `commonmark` (AST with source positions, but weaker GFM/table and task-list support); hand-written regex parser (rejected by the spec and too fragile).

### D3. Host-owned parsing and sanitized document DTOs

The host parses every document and sends normalized DTOs to the webview. A shared `src/shared/openspec.ts` defines the wire model: project summary, tree nodes, element details, sanitized block nodes, diagnostics, diff hunks and review records. Links are validated to `https:`, `http:` or relative workspace paths; raw HTML is never enabled. Document View renders the same block tree, so unknown content is preserved without `dangerouslySetInnerHTML`. The webview never receives a path it can read directly.

**Alternatives considered:** parsing in the webview (rejected: duplicates logic, bundles a parser, and puts trust decisions in the UI); sending raw Markdown and rendering with an HTML converter (rejected: CSP and injection risk).

### D4. Layered modules beside the existing board modules

Proposed layout:

```text
src/domain/openspec/types.ts              semantic model and element identity
src/application/openspec/ports.ts         repository/scanner/clock ports
src/application/openspec/openspecService.ts  use cases: load, element, compare, review
src/infrastructure/openspec/markdown.ts   markdown-it adapter and tree builder
src/infrastructure/openspec/scanner.ts    openspec/ discovery and classification
src/infrastructure/openspec/semantics.ts  OpenSpec conventions over the Markdown tree
src/infrastructure/openspec/comparison.ts requirement matching and diff
src/infrastructure/openspec/reviewStore.ts local review persistence
src/vscode/openspecSession.ts             service wiring for the selected root
src/vscode/openspecWatcher.ts             debounced `openspec/**` watcher
src/vscode/openspecMessageRouter.ts       typed OpenSpec protocol routing
src/webview/openspec/*                    React feature (tree, details, tabs, review)
src/webview/components/ProductNav.tsx     Board/OpenSpec switcher
src/shared/openspec.ts                    wire DTOs and shared display helpers
```

`session.ts` becomes a workspace session holding both `BoardService` and `OpenSpecService`; the board service construction stays untouched. The OpenSpec service depends on ports, not on VS Code APIs, so unit tests can use an in-memory filesystem.

**Alternatives considered:** extending `BoardService` (rejected: unrelated domain and much larger test surface); a separate extension module with its own panel (rejected by D1).

### D5. Split load model: index first, details on demand

`openspec/load` returns a compact `OpenSpecIndex`: project state, capabilities and change summaries, a flat searchable element index (id, kind, display name, plain text excerpt, path, review status), diagnostics and counts. It does not return every full document body. `openspec/element` returns the selected element's structured detail and the sanitized block tree needed for Structured and Document views. `openspec/compare` returns the diff for one requirement. `openspec/review/load` and `openspec/review/update` handle review state. `openspec/updated` pushes the refreshed index or affected elements after debounced file changes.

This bounds the initial payload for large projects. The search index is normalized once in the host; the webview debounces queries over it. Element detail is cached by `(path, contentHash, elementKey)`.

**Alternatives considered:** one giant snapshot (rejected: memory and first-paint cost); per-node lazy loading for every tree node (rejected: too chatty for a tree that must show requirements and scenarios).

### D6. Review storage in a hidden JSON store under `.ikanban`

Review data lives at `.ikanban/.openspec-review/reviews.json`. The leading dot keeps the directory out of `listColumnDirectories()`, JSON keeps it out of `BoardWatcher`'s `**/*.yaml` glob, and the location satisfies the requirement to keep data under `.ikanban` while never touching `openspec/`. The file is a versioned object:

```json
{
  "version": 1,
  "records": [
    {
      "workspace": "<workspace-uri-key>",
      "document": "openspec/specs/task-management/spec.md",
      "elementKey": "requirement:<stable-slug>#scenario:<stable-slug>",
      "kind": "requirement",
      "state": "reviewed",
      "contentHash": "sha256:...",
      "reviewedAt": "2026-12-01T12:00:00.000Z",
      "note": "optional"
    }
  ]
}
```

Writes use temp-file + rename and a host-side serialized mutation queue, matching the existing safe-write approach. A malformed file is reported and retained as-is; it never blocks reading OpenSpec content.

**Alternatives considered:** YAML next to board data (rejected: watcher and column-directory side effects); one file per element (rejected: too many files); VS Code `workspaceState` (rejected: not portable and not reviewable with the workspace).

### D7. Stable element identity and semantic hashing

Element keys use the document-relative path plus a stable slug derived from the requirement/scenario title and, for duplicates, the source ordinal. Line numbers are never identities. A review record stores a semantic content hash computed from the normalized requirement title/body/scenarios or scenario steps (whitespace collapsed, Markdown emphasis normalized, ordering preserved). A raw-file hash is kept for cache invalidation; a change to the raw hash with an equal semantic hash keeps the review valid. A changed semantic hash marks the record `content-updated` and preserves the old note as previous-version data.

**Alternatives considered:** title-only identity (breaks on duplicates and renames); line ranges (break on edits); full raw hash (invalidates on formatting-only changes).

### D8. Requirement comparison by explicit identity, then rename, never by guess

The comparer resolves a delta requirement in this order: exact current title, explicit `RENAMED FROM` target, normalized identifier, and finally a normalized-title match only when unique. If zero or multiple matches remain, it returns an ambiguity/no-match result. Text diff is a line/word diff over normalized blocks; scenario diff uses the same stable scenario keys. No AI and no mutation of source files. The result includes a confidence reason so the UI can explain the match.

**Alternatives considered:** fuzzy semantic matching (rejected for false positives); AI summaries (out of scope).

### D9. Scanner, cache and incremental refresh

The scanner walks only the selected `openspec/` root using `WorkspaceFileSystem.readDirectory`, rejects unsafe relative paths, skips symbolic links and caps traversal at the project boundary. Files are read through the existing URI abstraction. A `ParseCache` keyed by normalized path stores raw hash, parse timestamp, semantic model and diagnostics. On a watcher event, only the changed path and the owning capability/change are reparsed; index counts are recomputed from the affected subtree. A full rescan is the fallback when a change moves across groups or the config changes.

**Alternatives considered:** rescan on every event (rejected: large projects); a persistent on-disk parse cache (unnecessary for this release; a source edit invalidates quickly and the in-memory cache is enough).

### D10. Message routing and panel wiring

`BoardPanel` owns a `PanelMessageRouter` that parses once and dispatches `openspec/*` to `OpenSpecMessageRouter` and everything else to the existing `MessageRouter`. Each router keeps its own in-flight request set. `OpenSpecMessageRouter` depends on `OpenSpecService` and the existing `file/open` host action. `BoardPanel` owns both `BoardWatcher` and `OpenSpecWatcher`; the OpenSpec watcher watches `openspec/**/*.md` and `openspec/config.yaml` under the selected root, debounces 250 ms and pushes `openspec/updated`.

**Alternatives considered:** one huge switch in `MessageRouter` (rejected: couples unrelated services and makes board tests brittle); letting the webview read files (rejected: violates the architecture and CSP).

### D11. Display names and navigation

A pure formatter converts kebab-case path segments to title case for display only; the original path stays in tooltips and details. `ProductNav` is a compact, keyboard-accessible two-entry switcher rendered above the active surface. The board header keeps all existing actions. Tree expansion and selection are stored in an explorer reducer; expansion is reconstructed from ancestor IDs after an index refresh so updates do not collapse the current path.

### D12. Testability and QA matrix

Unit tests cover pure domain/parsing/comparison/review logic with fixture Markdown. Integration tests exercise `OpenSpecService` against a temporary workspace and `OpenSpecMessageRouter` through the protocol. Extension tests use a fixture `openspec/` tree and the real VS Code host. React tests cover the tree, cards, scenario blocks, tabs, comparison, review actions, filters, focus mode, resizing and themes. The matrix below is the acceptance checklist; each row becomes a test or an explicit manual verification where noted.

| ID | Scenario | Precondition | Action | Expected | Type |
|---|---|---|---|---|---|
| QA-01 | Detect project | Workspace has `openspec/specs` | Load explorer | Capabilities and counts appear | Unit + Integration |
| QA-02 | No project | No `openspec/` | Load explorer | `No OpenSpec project found`, no writes | Unit + UI |
| QA-03 | Partial change | Change has only proposal | Load tree | Change listed, optional artifacts absent, no error | Unit |
| QA-04 | Nested capability | `specs/identity/user-auth/spec.md` | Load tree | Nested path shown, original ID in tooltip | Unit + UI |
| QA-05 | Requirement/scenario model | Spec with requirements and scenarios | Parse | Correct text, order, counts and source lines | Unit |
| QA-06 | Fenced code heading | Spec with `#` inside a fence | Parse | No extra requirement/section | Unit |
| QA-07 | Scenario steps | GIVEN/WHEN/THEN/AND/BUT | Render | Ordered, aligned steps; no text loss | Unit + UI |
| QA-08 | Free-form scenario | Scenario with bullets only | Render | Full content, no invented steps | Unit |
| QA-09 | Delta classification | ADDED/MODIFIED/REMOVED/RENAMED | Open Specifications | Correct groups, labels, icons and colors | Unit + UI |
| QA-10 | Rename comparison | Rename with FROM/TO | Compare | Current requirement matched and diff shown | Unit + Integration |
| QA-11 | Ambiguous comparison | Two same-title current requirements | Compare | Warning, no false diff | Unit |
| QA-12 | Task progress | 4 of 10 tasks checked | Open Tasks | 40% progress; groups and subtasks correct | Unit + UI |
| QA-13 | Tasks read-only | Tasks tab open | Toggle checkbox | No file change, state unchanged | UI |
| QA-14 | Tree navigation | Loaded project | Expand/collapse/select | Details change only; tree state preserved | UI |
| QA-15 | Search | Phrase in a scenario | Type query | Contextual result, highlight, tree expands | Unit + UI |
| QA-16 | Filters | Mixed review states | Enable not-reviewed | Only pending elements remain; clear restores | UI |
| QA-17 | Review persistence | Trusted workspace | Mark requirement/scenario and add note | JSON stored under `.ikanban`, markdown unchanged | Unit + Integration |
| QA-18 | Review invalidation | Reviewed element edited semantically | Reload | `Content Updated`, prior note retained | Unit + Integration |
| QA-19 | Formatting-only edit | Reviewed element whitespace changes | Reload | Review remains valid | Unit |
| QA-20 | Progress semantics | Requirement + 2 scenarios partly reviewed | Open overview | Requirement not fully reviewed until all reviewed | Unit + UI |
| QA-21 | External refresh | Change a spec file | Wait debounce | Affected models refresh; selection preserved | Integration |
| QA-22 | Selected element deleted | Delete selected requirement | Refresh | Friendly missing state, explorer usable | Integration + UI |
| QA-23 | Multi-root isolation | Two roots with OpenSpec | Switch root | Only selected root data and reviews appear | Integration |
| QA-24 | Untrusted workspace | Untrusted root | Attempt review | Blocked with message, no write | Integration |
| QA-25 | Injection safety | HTML/script in Markdown | Render | Literal text, no execution or remote load | Unit + UI |
| QA-26 | Large project | 1,000 requirements | Load/search/scroll | Responsive, limited initial payload | Manual + Integration |
| QA-27 | Theme and layout | Light/dark/high contrast | Switch theme/resize | Readable, state preserved, color not sole signal | UI |
| QA-28 | Open source file | Requirement selected | Open Source File | File opens at its line | Integration + UI |
| QA-29 | Document view | Unknown section in source | Switch view | Full content remains visible | Unit + UI |
| QA-30 | Archive group | Archived change exists | Open explorer | Collapsed neutral group, readable, no actions | Unit + UI |

## Risks / Trade-offs

- **Markdown edge cases** → The parser is token-tree based and tested against fixtures for fences, tables, nested lists, Unicode and unknown sections; diagnostics preserve fallback content.
- **Large payload or slow first paint** → Index/details split, parse cache, incremental refresh and a debounced search index; tree windowing is applied above a threshold.
- **Keeping both areas mounted increases memory** → Only the OpenSpec index and visible detail are retained; no raw documents are kept after the element cache limit; the inactive area uses `hidden`.
- **Review file conflicts between windows** → Serialized writes plus a revision check; a conflict reports a reload action instead of overwriting.
- **Watcher chatter from external tools** → 250 ms debounce, affected-path filtering and a full-rescan fallback only for structural moves.
- **Comparison false positives** → Strict exact/rename matching with an ambiguity result instead of fuzzy guessing.
- **Custom schema artifacts** → Generic block rendering and artifact presentation prevent data loss when the schema is unknown.
- **CommonJS/ESM dependency choice** → `markdown-it` avoids ESM-only runtime loading in the host; the design keeps the parser behind an adapter so it can be replaced.
- **Line drift in `Open Source File`** → Line positions are recomputed on every parse; if the document changed, the action uses the latest parse or reports that the location is stale.

## Migration Plan

1. Ship the feature additively: no existing board schema, files or commands change behavior.
2. Add the new command and protocol types; existing clients ignore the new types.
3. Create `.ikanban/.openspec-review/` lazily on the first review write only.
4. Rollback by removing the command, the OpenSpec protocol branches and the hidden review directory; OpenSpec documents and boards need no migration.

## Open Questions

None blocking planning. The exact visual density of the requirement card and the threshold for tree windowing can be tuned during implementation without changing the specs or the task breakdown.
