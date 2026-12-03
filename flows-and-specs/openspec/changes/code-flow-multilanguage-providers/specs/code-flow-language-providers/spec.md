# Spec Delta

## Purpose

Defines the language-neutral provider contract and registry that lets the same Code Flow engine explore Dart, TypeScript, TypeScript React, JavaScript and JavaScript React documents using public VS Code language providers.

## ADDED Requirements

### Requirement: Supported languages and identification

The feature SHALL support the language identifiers `dart`, `typescript`, `typescriptreact`, `javascript` and `javascriptreact`. It SHALL determine the language from the open document's `languageId` whenever a document is available. It SHALL use file-extension mapping only as a fallback, and SHALL map `.ts`, `.mts` and `.cts` to TypeScript, `.tsx` to TypeScript React, `.js`, `.mjs` and `.cjs` to JavaScript and `.jsx` to JavaScript React.

#### Scenario: Document language wins

- **WHEN** a `.ts` file is opened with `languageId` `typescriptreact`
- **THEN** the feature treats it as TypeScript React rather than TypeScript

#### Scenario: Extension fallback

- **WHEN** no open document is available and the path ends in `.mjs`
- **THEN** the feature maps it to JavaScript for provider selection

#### Scenario: Unsupported language

- **WHEN** the user requests exploration for a supported provider but an unsupported language document
- **THEN** the feature reports that the language is unsupported and starts no flow

### Requirement: Language provider registry

The feature SHALL resolve a language provider adapter through a registry keyed by supported language. Dart SHALL use its existing adapter and availability check. TypeScript, TypeScript React, JavaScript and JavaScript React SHALL share one adapter implementation. The registry SHALL NOT start another language server, open a parallel LSP connection, access private extension APIs or assume that a provider is available because a grammar is installed.

#### Scenario: Resolve a TypeScript adapter

- **WHEN** the selected document has `languageId` `typescript`
- **THEN** the registry returns the TypeScript/JavaScript adapter

#### Scenario: Resolve a Dart adapter

- **WHEN** the selected document has `languageId` `dart`
- **THEN** the registry returns the Dart adapter and no TypeScript adapter is consulted

#### Scenario: No duplicate language server

- **WHEN** TypeScript exploration starts
- **THEN** the feature uses the commands served by VS Code's existing TypeScript language features and starts no additional server

### Requirement: Capability and outcome semantics

Every provider operation SHALL report an outcome that distinguishes success, empty result, unsupported operation, provider unavailable, ambiguous result, partial result, timeout, stale result and error. An empty result SHALL NOT be presented as proof that a symbol has no calls, implementations or references when the provider capability is unavailable or unsupported. The feature SHALL NOT invent provider capabilities and SHALL expose the limitation to the user.

#### Scenario: Empty outgoing calls

- **WHEN** `provideOutgoingCalls` returns an empty array for a valid item
- **THEN** the interface reports an empty provider result rather than claiming the function has no calls

#### Scenario: Unsupported implementation provider

- **WHEN** the implementation command is unavailable or returns an unsupported outcome
- **THEN** the interface reports that implementations could not be determined and offers definitions or references where available

#### Scenario: Partial result

- **WHEN** a provider result exceeds the supported normalized result limit
- **THEN** the loaded portion is shown and explicitly marked partial

#### Scenario: Ambiguous result

- **WHEN** a lookup returns several plausible symbols and no single destination is supported by evidence
- **THEN** the feature asks the user to choose or reports the ambiguity without inventing a relationship

### Requirement: TypeScript and JavaScript call exploration

The TypeScript/JavaScript adapter SHALL support function declarations, arrow functions assigned to variables, function expressions, class methods, static methods, object methods, constructors, exported functions, default and named exports, asynchronous functions, imported and aliased functions, barrel re-exports, interfaces, abstract classes, generic methods, closures, callbacks and optional chaining. It SHALL preserve provider call-hierarchy handles and SHALL use the same lazy direct-call semantics as the Dart adapter.

When a call cannot be statically resolved, the feature SHALL preserve the known call-site information, display an unresolved state, allow navigation to the original location and offer definition/reference navigation when available. It SHALL NOT invent a destination from a name match.

#### Scenario: Class method flow

- **WHEN** a TypeScript controller method calls a use case
- **THEN** expanding the controller method returns the use case as a direct call with its declaration location

#### Scenario: Arrow function assigned to a variable

- **WHEN** an exported arrow function is prepared as a call-hierarchy root
- **THEN** the feature identifies the function and can retrieve its direct calls when the provider supports it

#### Scenario: Aliased import

- **WHEN** a function is imported under a local alias
- **THEN** navigation reaches the original declaration when the provider resolves it

#### Scenario: Unresolved dynamic call

- **WHEN** JavaScript calls a function selected dynamically
- **THEN** the call site is shown as unresolved and no destination is fabricated

#### Scenario: Optional chaining

- **WHEN** a method is invoked through optional chaining
- **THEN** the resolved target is shown when the provider reports it and an unresolved state is shown otherwise

### Requirement: React and Fastify relationship semantics

The feature SHALL distinguish direct function invocation from references, callback registration, JSX rendering, plugin registration and framework handler registration. It SHALL represent a relationship as a direct call only when the provider reports a call-hierarchy call. It SHALL allow exploring a referenced function through definition or reference navigation, and SHALL mark the relationship as a reference or registration rather than a direct call.

#### Scenario: Event handler to service

- **WHEN** a React event handler calls a custom hook or service function directly
- **THEN** the direct call is represented and can be expanded

#### Scenario: Hook return value

- **WHEN** an event handler calls a function returned by a hook
- **THEN** the feature does not claim that the hook executes inside the handler; it represents the reference only when evidence supports it

#### Scenario: Fastify route registration

- **WHEN** a route handler is passed to a route registration function
- **THEN** the feature does not present registration as execution of the handler; it offers definition/reference navigation or a manual binding

#### Scenario: JSX component reference

- **WHEN** a component is referenced in JSX
- **THEN** the feature does not treat rendering as a conventional direct call

### Requirement: Language-aware classification and source presentation

The feature SHALL classify workspace code, external packages, runtime/SDK code and generated or declaration code using the active workspace folders and language. It SHALL treat `node_modules` as external, respect generated-file patterns per language, and SHALL NOT classify every file outside the first workspace folder as external. The source reader SHALL display the document language, use language-appropriate syntax highlighting and show an explicit unsupported-highlighting fallback rather than rendering another language's grammar.

#### Scenario: TypeScript workspace code

- **WHEN** a TypeScript file lies inside a workspace folder and not in `node_modules`
- **THEN** it is classified as workspace code

#### Scenario: Node module

- **WHEN** a call points into `node_modules`
- **THEN** it is classified as external and hidden by default

#### Scenario: TypeScript declaration file

- **WHEN** a call points to a `.d.ts` declaration file
- **THEN** it is classified as generated or declaration code according to configuration and is hidden by default

#### Scenario: Source language label

- **WHEN** a TypeScript source is displayed
- **THEN** the source reader labels and highlights it as TypeScript, not Dart

#### Scenario: Unsupported highlighter

- **WHEN** no safe highlighter exists for the document language
- **THEN** the source is rendered as escaped plain text with the language label and no incorrect grammar

### Requirement: Cross-language invalidation and workspace isolation

The feature SHALL observe changes for every supported source extension and language. A change, save, rename or delete of a supported document SHALL invalidate affected semantic data, advance the analysis generation and discard stale responses. Changing workspace folders SHALL invalidate the previous workspace's session and caches and SHALL NOT reuse them in another workspace.

#### Scenario: TypeScript file changes

- **WHEN** a TypeScript document used by the session changes
- **THEN** affected nodes are marked stale and stale responses are discarded

#### Scenario: Mixed workspace changes

- **WHEN** a Dart file and a TypeScript file change in the same session
- **THEN** both affected areas are invalidated without rebuilding the whole graph automatically

#### Scenario: Switch workspace folder

- **WHEN** the user starts exploring another workspace folder
- **THEN** cached provider results from the previous folder are not reused
