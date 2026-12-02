# Design

## Context

See `proposal.md` for motivation. This change builds on `code-flow-dart-foundation-hardening`; the engine already has workspace-scoped identity, exact limits, stale-child replacement, occurrence-aware projection and bounded diagnostics. The remaining Dart-only assumptions are in `shared/codeflow.ts`, `CodeFlowService`, `SourceCodeService`, `CodeFlowWatcher`, `VscodeDartProviderApi`, the webview source highlighter and the command/menu contributions.

VS Code ships TypeScript and JavaScript language features. They expose the same public commands used for Dart, but they operate on the document language and may return different document-symbol kinds, especially for arrow functions assigned to variables. There is no separate server to start and no new dependency required.

## Goals / Non-Goals

**Goals:**

- Add TypeScript, TypeScript React, JavaScript and JavaScript React through the existing engine.
- Make provider capability and outcome explicit instead of inferring from empty arrays.
- Preserve native handles and complete source for every supported language.
- Keep Dart behavior unchanged and avoid cross-language cache contamination.

**Non-Goals:**

- A custom TypeScript/JavaScript indexer, compiler API integration or type checker.
- Automatic Fastify route-to-handler or JSX-to-component resolution.
- Runtime tracing, endpoint inference or DI-container resolution.
- The project explorer, reading mode or final acceptance harness.

## Decisions

### 1. Registry resolves by document language

`LanguageProviderRegistry` maps the supported language identifiers to adapters. `CodeFlowService` receives a document language (from `TextDocument.languageId` or an extension fallback) and asks the registry for the adapter. The Dart adapter keeps its extension-availability check; the TypeScript/JavaScript adapter treats the built-in language features as the provider and reports a command failure as unavailable rather than checking for an extension by name.

Alternatives considered: one mega-adapter with `if (language === ...)` branches (hard to test and violates the adapter boundary) and checking the installed extensions list (the built-in TypeScript features are not a normal marketplace extension).

### 2. Provider outcomes are explicit values

Adapter operations return a discriminated result instead of a bare array:

```ts
type ProviderOutcome<T> =
  | { status: 'success'; value: T }
  | { status: 'empty'; value: T }
  | { status: 'partial'; value: T; message: string }
  | { status: 'unsupported' | 'unavailable' | 'ambiguous'; message: string }
  | { status: 'error' | 'timeout' | 'stale'; message: string };
```

The engine records the outcome on the node or session and projects it into `CodeFlowStatus`/node state. `empty` is a successful provider response with zero results; `unsupported` and `unavailable` are limitations and produce an explicit UI state. The fake adapter and all existing tests are updated to the new return type.

Alternatives considered: keeping arrays and adding a `lastError` field (race-prone and not testable), and throwing for empty results (conflates empty with failure).

### 3. Shared TypeScript/JavaScript adapter, shared native-handle rule

One `TypeScriptJavaScriptLanguageProviderAdapter` serves all four TypeScript/JavaScript language identifiers. It uses the same `VscodeLanguageProviderApi` primitives as Dart, with a language-aware classifier. The adapter stores the exact `CallHierarchyItem` returned by `prepareCallHierarchy` and passes it to `provideOutgoingCalls`. Implementation candidates are prepared at their declaration location before expansion, exactly as in the Dart foundation; a candidate without a handle becomes an explicit unresolved occurrence.

For document symbols, `SymbolKind.Function` maps to `function`, `Method` to `method`, `Constructor` to `constructor`, `Class` to `class`, `Interface` to `interface`, `Property`/`Field` to field/property, and `Variable`/`Constant` to `unknown` unless the provider's detail unambiguously indicates a function. The adapter does not invent a function kind for a variable.

### 4. Language-aware classification and generated patterns

Replace `classifyDartUri` with a language-aware classifier that receives workspace roots, language and configuration. Rules:

- Paths inside an authorized workspace folder are workspace code.
- `node_modules` is external.
- Dart SDK/Flutter paths are SDK code for Dart only.
- TypeScript library paths are SDK code for TypeScript/JavaScript.
- Dart generated suffixes keep their existing defaults.
- TypeScript/JavaScript generated or declaration suffixes are configurable (defaults include `.d.ts`, `.generated.ts`, `.gen.ts`, `.generated.js`, `.gen.js`).
- Unauthorized roots are external, not “everything outside the first folder”.

The classifier is pure and unit-tested; the adapter supplies workspace roots from `vscode.workspace.workspaceFolders`.

### 5. Source highlighting is a language-to-grammar mapping

Add a small `highlightSource(text, language)` function. Dart uses `dart`; TypeScript and TypeScript React use `typescript`; JavaScript and JavaScript React use `javascript`. If a grammar is unavailable or throws, return escaped plain text and let the UI show the language label. Never use the Dart highlighter for non-Dart source.

### 6. Invalidation watches supported source files

`CodeFlowWatcher` observes a single `**/*.{dart,ts,mts,cts,tsx,js,mjs,cjs,jsx}` pattern (or equivalent multiple watchers) and filters by supported `languageId`/extension. Document changes, saves, renames, deletes, workspace-folder changes and relevant `dart`/`typescript`/`javascript` configuration changes invalidate affected semantic data. Invalidating one language does not clear another language's still-valid entries unless the workspace itself changed.

### 7. React and Fastify evidence rules

The adapter only reports a `calls` edge when `provideOutgoingCalls` returns it. JSX references, callback registration, route registration and plugin registration are not converted into direct calls. The UI exposes definition/reference navigation as separate, explicitly labeled actions. Manual bindings remain a session-scoped relationship; the full manual-binding UX is delivered by the reading-workspace change, but the engine already supports the edge kind.

## Risks / Trade-offs

- **TypeScript arrow functions may not prepare as call-hierarchy roots in all provider versions** → detect the outcome, show the provider limitation, and still allow reading the symbol source and using definition/reference navigation. Record the exact provider version in the test report.
- **TypeScript language server readiness** → use bounded polling and one explicit retry; never use fixed sleeps as proof of readiness.
- **Provider outcomes increase the adapter surface** → centralize unwrapping in the engine and update fakes/tests in one pass.
- **Cross-language cache collisions** → include language and workspace identity in every key and test collisions explicitly.
- **TSX/JSX highlighting** → use TypeScript/JavaScript grammar as the safe fallback and label the document language; do not pretend to have a JSX grammar if none is bundled.
- **Node module paths in filters** → classify by workspace folders and path segments, not by substring alone.

## Migration Plan

No persisted data changes. The internal adapter return type changes, so all fakes and tests are updated together. Existing Dart sessions and cached results remain valid. The README, context menu and command descriptions are updated from “Dart” to the supported language set. If a real TypeScript provider is unavailable, the affected real-provider scenarios are reported BLOCKED rather than passed.

## Open Questions

- The exact document-symbol kind returned for arrow functions is provider-version dependent; the tests record the observed value and the adapter keeps `unknown` when no reliable classification exists.
