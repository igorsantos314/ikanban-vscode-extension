# Proposal

## Why

Code Flow Explorer is currently Dart-only at every layer: the shared node type hardcodes `language: 'dart'`, the service rejects non-Dart documents, the source service emits Dart source, the watcher only observes `.dart`, and the UI labels everything as Dart. Developers working on TypeScript, React, JavaScript or Fastify projects cannot use the same comprehension workflow even though VS Code already ships the required language providers.

The Dart foundation is stabilized and instrumented by `code-flow-dart-foundation-hardening`. This change reuses that engine and adds language-neutral provider selection with real TypeScript and JavaScript support.

## What Changes

- Replace the Dart-only language type with the supported language identifier set: `dart`, `typescript`, `typescriptreact`, `javascript`, `javascriptreact`. Use the document `languageId` first and fall back to extension mapping only when no document is available.
- Introduce a `LanguageProviderAdapter` contract with explicit capability and outcome reporting. Every operation SHALL distinguish success, empty result, unsupported operation, provider unavailable, ambiguous result, partial result, timeout, stale result and error. An empty result SHALL NOT be presented as a proven absence when the capability is unknown.
- Add a `LanguageProviderRegistry` that resolves the adapter from the document language. Add a shared TypeScript/JavaScript adapter and keep the existing Dart adapter behind the same contract. Do not start additional language servers or connect to private APIs.
- Preserve native provider handles for TypeScript and JavaScript exactly as for Dart. Use only public commands: `prepareCallHierarchy`, `provideOutgoingCalls`, `executeImplementationProvider`, `executeDocumentSymbolProvider`, `executeWorkspaceSymbolProvider`, `executeDefinitionProvider`, `executeReferenceProvider`, `executeHoverProvider`, `openTextDocument` and `workspace.fs`.
- Generalize classification, filters and source rendering: `node_modules` is external, generated/declaration files are configurable per language, workspace roots determine internal code, and the source reader uses the document language for highlighting and labels.
- Generalize invalidation: watch every supported source extension and language, not only Dart, and invalidate affected semantic caches on change, save, rename, delete and workspace-folder change.
- Add controlled fixtures and hand-written ground truth for TypeScript/Fastify, React TypeScript and JavaScript (CommonJS and ECMAScript modules), including interfaces, implementations, aliased imports, barrel exports, arrow functions, callbacks, async methods and an intentionally unresolved dynamic call.
- Add real-provider Extension Host tests for TypeScript and JavaScript using VS Code's built-in providers, plus unit and integration tests for registry selection, capability outcomes, classification, source highlighting and invalidation.

## Capabilities

### New Capabilities

- `code-flow-language-providers`: language-neutral adapter contract, provider registry, capability/outcome semantics, TypeScript/JavaScript/React providers, language-aware classification, source rendering and invalidation.

### Modified Capabilities

- `code-flow-engine`: nodes and sessions become language-neutral; provider selection is resolved per symbol/document; language is preserved in snapshots and caches.
- `code-flow-dart-analysis`: Dart remains supported through the shared contract and SHALL NOT be the implicit default for every document.
- `code-flow-ui`: language labels, highlighting and language-specific filters replace Dart-only labels; provider limitation states are shown per language.

## Impact

- **Shared types**: `CodeFlowNode.language`, source language, search results and protocol payloads gain the supported language set; existing Dart values remain valid.
- **Application**: registry-based `CodeFlowService`, language-neutral engine nodes, capability-aware outcomes and per-language cache keys.
- **Infrastructure**: new shared VS Code provider API for TypeScript/JavaScript; generalized URI classification; generalized source highlighting contract; watcher patterns for all supported extensions.
- **VS Code host**: command/context-menu enablement for the supported languages, language-aware availability messages and invalidation.
- **Webview**: language label and highlighting in the source reader; no Dart-only copy.
- **Tests**: new fixtures and ground truth for Fastify, React and JavaScript; real-provider TypeScript/JavaScript suites; registry and classification tests.
- **Compatibility**: Dart behavior from the foundation change is preserved. No new runtime dependency, language server or network access is introduced.
