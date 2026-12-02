# Tasks

## 1. Language-neutral contract and registry

- [ ] 1.1 Replace the Dart-only language field with the supported language identifier union and use the document `languageId` in node, source, search and protocol data; add tests for `.mts`/`.cts`/`.mjs`/`.cjs` fallback and unsupported languages.
- [ ] 1.2 Introduce the `ProviderOutcome<T>` result type and update the provider port, fake adapters and all call sites; add tests for success, empty, unsupported, unavailable, ambiguous, partial, timeout, stale and error.
- [ ] 1.3 Add `LanguageProviderRegistry` keyed by language, with Dart and TypeScript/JavaScript resolution; add tests proving a TypeScript document never reaches the Dart adapter.
- [ ] 1.4 Update `CodeFlowService.resolveEntry`, availability checks, search and start paths to use the registry and language-aware messages; add tests for supported, unsupported and provider-missing languages.
- [ ] 1.5 Preserve language in node identity and cache keys; add cross-language and cross-workspace cache isolation tests.

## 2. TypeScript and JavaScript adapter

- [ ] 2.1 Implement the shared `TypeScriptJavaScriptLanguageProviderAdapter` over public VS Code commands for prepare, outgoing calls, implementations, document symbols, workspace symbols, documents and editor opening; test each command mapping with a fake API.
- [ ] 2.2 Preserve native `CallHierarchyItem` handles and prepare implementation candidates at their declaration location before expansion; add tests for resolved, unresolved and location-only candidates.
- [ ] 2.3 Map document-symbol kinds and owner/qualified names for functions, methods, constructors, classes, interfaces, properties and variables; keep variable/arrow classification unknown unless the provider gives reliable evidence; add mapping tests.
- [ ] 2.4 Implement the call-site and unresolved-call outcomes for dynamic JavaScript, optional chaining and missing provider support; verify no destination is fabricated.
- [ ] 2.5 Keep React and Fastify references, registrations and JSX rendering out of the direct-call edge kind; add adapter tests for these cases.

## 3. Classification, source and highlighting

- [ ] 3.1 Replace the Dart-only classifier with a language-aware classifier for workspace, external, SDK and generated/declaration code; add tests for workspace roots, `node_modules`, Dart SDK paths, TypeScript library paths and configurable generated suffixes.
- [ ] 3.2 Add the TypeScript/JavaScript generated-suffix configuration and keep the existing Dart setting working; test defaults and overrides.
- [ ] 3.3 Generalize source results with the document language and make the source service language-neutral; add tests for TypeScript, TSX, JavaScript and JSX source extraction.
- [ ] 3.4 Add `highlightSource(text, language)` mapping and use it in the source reader; test that Dart, TypeScript and JavaScript use their own grammar and that an unavailable grammar falls back to escaped text.
- [ ] 3.5 Update availability, search, empty-state and limitation copy to name the active language; verify Dart messaging still appears only for Dart.

## 4. Commands, watcher and invalidation

- [ ] 4.1 Update the command and editor context-menu contribution so supported language IDs can start a flow; verify the command palette and editor entry points for each language.
- [ ] 4.2 Generalize `CodeFlowWatcher` to supported extensions and language IDs, including rename, delete, workspace-folder and relevant configuration changes; add watcher tests for each language.
- [ ] 4.3 Ensure invalidation of one language does not clear another language's valid entries unless the workspace changed; add a mixed workspace test.

## 5. Fixtures and real-provider tests

- [ ] 5.1 Add Fixture B (TypeScript Fastify) with route, controller, use case, repository interface, implementation, data source and validator, using local modules and no external dependency.
- [ ] 5.2 Add Fixture C (React TypeScript) with `CustomerForm.tsx`, a custom hook, a service, an HTTP client and a validator, covering event handlers, arrow functions, async services and callbacks.
- [ ] 5.3 Add Fixture D (JavaScript) with CommonJS and ECMAScript modules, classes, exported functions, arrow functions, JSDoc, closures and an intentionally unresolved dynamic call.
- [ ] 5.4 Add `tsconfig.json`/`jsconfig.json` and path aliases or barrel exports needed to exercise the provider; document any provider limitation that prevents a scenario.
- [ ] 5.5 Write hand-authored expected-results documents for Fixtures B, C and D; do not generate them from the engine.
- [ ] 5.6 Add real-provider Extension Host tests for TypeScript and JavaScript: prepare, direct calls, implementations, complete source and one unresolved scenario; classify BLOCKED when the provider is unavailable.
- [ ] 5.7 Add cross-language regression tests that start with Dart, TypeScript and JavaScript in the same workspace and verify isolation and correct language selection.

## 6. Documentation and verification

- [ ] 6.1 Update `README.md`, `docs/code-flow-poc.md` and command descriptions to list supported languages and provider limitations.
- [ ] 6.2 Run `npm run check` and fix all type, lint and unit failures.
- [ ] 6.3 Run `npm run test:integration` with the TypeScript/JavaScript fixtures and record passed, failed and blocked scenarios.
- [ ] 6.4 Perform a manual source-reader pass for each language and record visual evidence or the reason review is pending.
- [ ] 6.5 Update the QA matrix rows covered by this change and do not mark unavailable provider scenarios as passed.
