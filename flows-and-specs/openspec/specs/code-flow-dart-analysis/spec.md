# code-flow-dart-analysis Specification

## Purpose
Defines the Dart adapter over the public VS Code language-provider commands: entry-symbol resolution, direct outgoing calls, complete source extraction, candidate implementations, symbol search and provider availability handling.

## Requirements

### Requirement: Provider availability and failure semantics

The feature SHALL support Dart documents only and SHALL detect whether the Dart extension and the required public language providers are available. It SHALL use `vscode.prepareCallHierarchy`, `vscode.provideOutgoingCalls`, `vscode.executeDefinitionProvider`, `vscode.executeImplementationProvider`, `vscode.executeDocumentSymbolProvider`, `vscode.executeWorkspaceSymbolProvider`, `vscode.executeHoverProvider` and `vscode.workspace.openTextDocument` only when needed by the requested operation. It SHALL NOT access private Dart extension APIs, start another Dart Analysis Server or open a parallel LSP connection. Unavailable providers, empty responses, ambiguous responses, partial responses and provider errors SHALL be represented distinctly. An empty response SHALL NOT be presented as proof that a symbol has no calls. A provider failure in one operation SHALL NOT disable the rest of the feature or any iKanban board feature.

#### Scenario: Dart extension unavailable

- **WHEN** the user opens the Code Flow Explorer without an available Dart language provider
- **THEN** the interface reports that Dart analysis is unavailable and the Kanban remains usable

#### Scenario: Empty outgoing-call response

- **WHEN** the provider returns an empty outgoing-call result
- **THEN** the interface reports "No calls returned" as a provider result, not as proof of no calls

#### Scenario: Provider throws

- **WHEN** a provider command rejects
- **THEN** the affected node reports an error and other loaded nodes remain usable

#### Scenario: No private integration

- **WHEN** the feature queries Dart analysis
- **THEN** it uses only public commands and does not start or connect to another analysis server

### Requirement: Entry symbol resolution

The feature SHALL validate that the active document is Dart before starting from the editor. It SHALL first resolve the symbol at the cursor with `vscode.prepareCallHierarchy`. When that call returns no item, the feature SHALL query `vscode.executeDocumentSymbolProvider` and select the innermost Dart function, method or constructor whose range contains the cursor, then retry `vscode.prepareCallHierarchy` at that symbol's selection range. When the cursor is on a call site or inside a method body, the enclosing declaration SHALL be used. When multiple valid call-hierarchy items are returned, the feature SHALL ask the user which symbol to use. When no valid symbol can be found, the feature SHALL distinguish the cause: Dart extension or analysis unavailable, cursor not inside a Dart function or method, or the provider returned no call hierarchy. The message SHALL be actionable and SHALL offer symbol search instead of opening an empty graph. Starting from the editor context menu and from the command palette SHALL use the same resolution rules. The resulting symbol SHALL become the root node of a new session.

#### Scenario: Cursor on a method name

- **WHEN** the user invokes Explore Code Flow with the cursor on a Dart method name
- **THEN** that method becomes the root and only its direct calls are loaded

#### Scenario: Cursor inside a method body

- **WHEN** the cursor is inside the body of a Dart method away from its name
- **THEN** the feature finds the enclosing method through document symbols and resolves it as the root

#### Scenario: Cursor on a call site

- **WHEN** the cursor is on a function or method call inside another Dart method
- **THEN** the enclosing caller method is resolved as the root rather than failing at the call site

#### Scenario: Nested function or callback

- **WHEN** the cursor is inside a nested Dart function or callback
- **THEN** the innermost enclosing function or method is selected when the provider exposes it

#### Scenario: Multiple valid symbols

- **WHEN** the provider returns more than one valid call-hierarchy item
- **THEN** the user can select which symbol becomes the root

#### Scenario: Non-Dart document

- **WHEN** the user invokes the command in a non-Dart document
- **THEN** a clear unsupported-language message is shown and no flow starts

#### Scenario: Dart analysis unavailable

- **WHEN** the Dart extension or analysis is unavailable
- **THEN** the message identifies the unavailable analysis and offers the symbol search instead of blaming the cursor position

#### Scenario: Cursor outside a symbol

- **WHEN** the cursor is in whitespace or outside any Dart function or method
- **THEN** the message explains that the cursor must be inside a function or method and offers symbol search

#### Scenario: No call hierarchy returned

- **WHEN** the provider still returns no call-hierarchy item at the enclosing declaration
- **THEN** the message records that the provider returned no hierarchy and no empty graph is opened

#### Scenario: No symbol found

- **WHEN** no call-hierarchy item can be resolved at the cursor or at the enclosing declaration
- **THEN** the interface explains the limitation and offers to search for a symbol instead of opening an empty graph

### Requirement: Direct outgoing calls

The feature SHALL retrieve only the direct calls of the requested symbol with `vscode.provideOutgoingCalls`. It SHALL normalize each returned call target into a node candidate and each call-site range into the originating symbol's coordinates, preserving every distinct call site even when the same target is called multiple times. It SHALL deduplicate target identities without discarding call-site locations. It SHALL NOT recurse into child calls during this operation. Undefined, empty, partial and failed responses SHALL be surfaced distinctly.

#### Scenario: Same target called twice

- **WHEN** a method calls the same function at two different lines
- **THEN** one target node is created with both call-site ranges preserved

#### Scenario: No outgoing calls

- **WHEN** the provider returns no outgoing calls for a symbol
- **THEN** the node is marked as having no returned calls and remains expandable no further

#### Scenario: Provider returns partial data

- **WHEN** the provider response is incomplete or exceeds supported limits
- **THEN** the loaded portion is shown and marked partial

### Requirement: Complete source extraction

For a selected symbol, the feature SHALL open the current `TextDocument` and present the complete declaration and body of the symbol, not only its declaration line or a call site. It SHALL prefer the full `CallHierarchyItem.range` when it is reliable, use `DocumentSymbol.range` as a complementary source, use the selection range to locate the declaration and preserve the original indentation. It SHALL display real document line numbers and distinguish the symbol range, the declaration selection range and call-site ranges. It SHALL NOT use a call-site range to extract the callee body and SHALL NOT determine the end of a function with naive regular expressions or brace counting. Invalid, stale or unsafe ranges SHALL produce an explicit limitation and an **Open in Editor** fallback instead of guessed code. Unsaved editor content SHALL be used when available. Source SHALL be read-only and rendered as text with Dart syntax highlighting. Very large source SHALL be virtualized or loaded in chunks and SHALL never be silently truncated; when it exceeds the supported budget, the interface SHALL say so and offer reading it in the editor.

#### Scenario: Asynchronous method with named parameters

- **WHEN** the selected symbol is an async method with named parameters
- **THEN** its complete signature and body are shown with original indentation and real line numbers

#### Scenario: Braces inside strings and comments

- **WHEN** a method body contains braces inside strings or comments
- **THEN** the extracted range still ends at the real method boundary

#### Scenario: Unsaved document changes

- **WHEN** the document has unsaved edits
- **THEN** the source shown reflects the current editor content

#### Scenario: Stale range

- **WHEN** the stored range no longer matches the current document
- **THEN** the interface reports the limitation and offers Open in Editor instead of showing arbitrary code

#### Scenario: Large function

- **WHEN** the symbol body exceeds the supported rendering budget
- **THEN** the interface informs the user and does not silently truncate the code

### Requirement: Candidate implementations

When a selected symbol is abstract or declared in an interface, the feature SHALL offer **Find Implementations** and SHALL query `vscode.executeImplementationProvider` only on explicit request. It SHALL normalize the returned locations into candidate nodes and `implementationCandidate` edges, deduplicate repeated candidates and expose them within the active filters and limits. One candidate SHALL be selectable; multiple candidates SHALL all be listed for user choice; an empty result SHALL be reported as a provider result with a retry option. A manually chosen candidate SHALL be recorded as `manualImplementationBinding` for the session. A candidate SHALL be labeled as a candidate and SHALL NOT be presented as the runtime-active implementation without evidence. The feature SHALL NOT infer implementations from naming conventions such as `RepositoryImpl` and SHALL NOT resolve GetIt, Injectable or other dependency-injection containers in the MVP.

#### Scenario: One implementation

- **WHEN** the user requests Find Implementations for an interface with one provider result
- **THEN** the candidate is shown and can be explored

#### Scenario: Multiple implementations

- **WHEN** the provider returns several implementations
- **THEN** all candidates within limits are listed and the user chooses which to explore

#### Scenario: No implementations

- **WHEN** the provider returns no implementations
- **THEN** the interface reports that no implementations were found and offers retry

#### Scenario: Manual binding

- **WHEN** the user selects a candidate to continue a path
- **THEN** the connection is marked manual and no source or DI registration is modified

#### Scenario: Naming convention is not evidence

- **WHEN** a class name ends in `Impl` but the provider returns no implementation for the interface
- **THEN** the feature does not invent that class as an implementation

### Requirement: Workspace symbol search

When the feature is opened without an entry symbol, it SHALL allow explicit Dart function and method search through `vscode.executeWorkspaceSymbolProvider`. It SHALL NOT perform a global symbol search automatically on open, SHALL debounce the query for 350 ms, SHALL limit results to 50, SHALL discard stale responses and SHALL NOT build its own workspace index. Selecting a result SHALL start a new flow from that symbol.

#### Scenario: Explicit search

- **WHEN** the user types a query and pauses
- **THEN** up to 50 matching Dart functions or methods are listed

#### Scenario: No automatic search

- **WHEN** the feature opens without an entry symbol
- **THEN** no workspace symbol query is sent until the user types or requests one

#### Scenario: Stale search response

- **WHEN** an older search response arrives after a newer query
- **THEN** the older response is ignored

### Requirement: Refresh and source-change handling

The feature SHALL provide **Refresh Node**, **Refresh Flow** and **Explore From Here**. Refresh Node SHALL revalidate the selected symbol and its direct calls against the current document. Refresh Flow SHALL revalidate loaded nodes conservatively and mark affected data stale rather than rebuilding the graph automatically. Explore From Here SHALL start a new flow with the selected symbol as root. Dart document changes, saves, file renames, deletions, workspace-folder changes and relevant Dart analysis-configuration changes SHALL trigger invalidation of affected semantic data, advance the analysis generation, discard responses from older generations and notify the user. Dirty open documents SHALL be considered current for source reads. The feature SHALL NOT use stale ranges to display code after a change without revalidation.

#### Scenario: Refresh a node after an edit

- **WHEN** the user edits a called method and activates Refresh Node
- **THEN** its current source and direct calls are revalidated

#### Scenario: External file rename

- **WHEN** a Dart file used by the session is renamed
- **THEN** affected nodes are marked stale and the user is notified

#### Scenario: Explore From Here

- **WHEN** the user activates Explore From Here on a selected node
- **THEN** a new session starts with that symbol as root

#### Scenario: No automatic full rebuild

- **WHEN** a document changes
- **THEN** the feature does not automatically rebuild the entire graph
