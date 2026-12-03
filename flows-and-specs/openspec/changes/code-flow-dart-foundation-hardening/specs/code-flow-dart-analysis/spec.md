# Spec Delta

## MODIFIED Requirements

### Requirement: Direct outgoing calls

The feature SHALL retrieve only the direct calls of the requested symbol with `vscode.provideOutgoingCalls`. It SHALL preserve the native call-hierarchy item returned by VS Code for the requested symbol and SHALL use that item for subsequent outgoing-call requests. It SHALL NOT reconstruct a call-hierarchy item from only a name, URI and position when a native item is available. It SHALL normalize each returned call target into a node candidate and each call-site range into the originating symbol's coordinates, preserving every distinct call site even when the same target is called multiple times. It SHALL deduplicate target identities without discarding call-site locations. It SHALL NOT recurse into child calls during this operation. Undefined, empty, partial and failed responses SHALL be surfaced distinctly.

#### Scenario: Same target called twice

- **WHEN** a method calls the same function at two different lines
- **THEN** one target node is created with both call-site ranges preserved

#### Scenario: No outgoing calls

- **WHEN** the provider returns no outgoing calls for a symbol
- **THEN** the node is marked as having no returned calls and remains expandable no further

#### Scenario: Provider returns partial data

- **WHEN** the provider response is incomplete or exceeds supported limits
- **THEN** the loaded portion is shown and marked partial

#### Scenario: Native handle is preserved

- **WHEN** the provider returns a call-hierarchy item for the root symbol
- **THEN** the exact native item is retained for later outgoing-call requests, including all provider-specific properties

#### Scenario: Candidate handle is prepared before expansion

- **WHEN** the user expands an implementation candidate that was discovered through the implementation provider
- **THEN** the feature first obtains a real call-hierarchy item at the candidate location and only then requests outgoing calls

#### Scenario: Candidate cannot be prepared

- **WHEN** no call-hierarchy item can be obtained at an implementation candidate location
- **THEN** the occurrence reports that its calls could not be resolved and remains readable through its source

### Requirement: Complete source extraction

For a selected symbol, the feature SHALL open the current `TextDocument` and present the complete declaration and body of the symbol, not only its declaration line or a call site. It SHALL prefer the full `CallHierarchyItem.range` when it is reliable, use `DocumentSymbol.range` as a complementary source, use the selection range to locate the declaration and preserve the original indentation. It SHALL display real document line numbers and distinguish the symbol range, the declaration selection range and call-site ranges. It SHALL validate a stored range against the current document version and line count before reading it. It SHALL NOT use a call-site range to extract the callee body and SHALL NOT determine the end of a function with naive regular expressions or brace counting. Invalid, stale or unsafe ranges SHALL produce an explicit limitation and an **Open in Editor** fallback instead of guessed code. Unsaved editor content SHALL be used when available. Source SHALL be read-only and rendered as text with Dart syntax highlighting. Very large source SHALL be virtualized or loaded in chunks and SHALL never be silently truncated; when it exceeds the supported budget, the interface SHALL say so and offer reading it in the editor.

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

#### Scenario: Call site is never used as the declaration

- **WHEN** the selected node was discovered through a call-site range
- **THEN** the source reader shows the callee declaration and complete body, not the calling line

#### Scenario: Document changed after the node was loaded

- **WHEN** the document version differs from the version used to resolve the range
- **THEN** the feature revalidates the symbol range before displaying source and reports a stale range when revalidation fails

### Requirement: Candidate implementations

When a selected symbol is abstract or declared in an interface, the feature SHALL offer **Find Implementations** and SHALL query `vscode.executeImplementationProvider` only on explicit request. It SHALL normalize the returned locations into candidate nodes and `implementationCandidate` edges, deduplicate repeated candidates and expose them within the active filters and limits. A returned location SHALL be resolved to its declaration symbol, owner context and symbol kind when the document-symbol provider can identify it; otherwise the candidate SHALL be marked as a location-only candidate and SHALL NOT claim an owner or abstract status that was not returned. One candidate SHALL be selectable; multiple candidates SHALL all be listed for user choice; an empty result SHALL be reported as a provider result with a retry option. A manually chosen candidate SHALL be recorded as `manualImplementationBinding` for the session. A candidate SHALL be labeled as a candidate and SHALL NOT be presented as the runtime-active implementation without evidence. The feature SHALL NOT infer implementations from naming conventions such as `RepositoryImpl` and SHALL NOT resolve GetIt, Injectable or other dependency-injection containers in the MVP.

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

#### Scenario: Implementation location resolves to a declaration

- **WHEN** the implementation provider returns a location inside a concrete method
- **THEN** the candidate carries the concrete declaration range, owning class and symbol kind from the document-symbol provider

#### Scenario: Location-only candidate

- **WHEN** the implementation location cannot be matched to a document symbol
- **THEN** the candidate is shown as location-only and is not given an invented owner, kind or abstract status
