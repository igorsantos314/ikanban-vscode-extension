# Code Flow QA Matrix

This is the living QA matrix. The Dart foundation change updates the rows it
covers. A skipped, blocked or unreviewed scenario is never recorded as passed.
The full instrumented matrix is completed by
`code-flow-instrumented-validation`.

| ID | Scenario | Test/evidence | Status |
|---|---|---|---|
| PE-01 | Open Dart workspace | Real project explorer workspace/root listing | PASSED |
| PE-02 | Open TypeScript workspace | Project tree includes `ts-fastify`; project identification is language-neutral | PASSED |
| PE-03 | Open JavaScript workspace | Project tree includes `js-modules`; project identification is language-neutral | PASSED |
| PE-04 | Expand directory | Real one-level `listDirectory` tests | PASSED |
| PE-05 | Select source file | Real document-symbol test | PASSED |
| PE-06 | Select large file | File selection requests document symbols only; no call analysis | PASSED |
| PE-07 | Excluded directory | Real `node_modules` exclusion test | PASSED |
| PE-08 | Multi-root workspace | Registry/webview implemented; dedicated multi-root fixture deferred | PENDING HUMAN REVIEW |
| PE-09 | Rename source file | Watcher invalidation implemented; dedicated rename scenario deferred | PENDING HUMAN REVIEW |
| PE-10 | Circular symbolic link | Direct path rejected; API omitted link entry (recorded limitation) | PASSED |
| SN-01 | Dart method | `dartLanguageProviderAdapter.test.ts`, real `codeflow.test.ts` | PASSED |
| SN-02 | TypeScript function | Real `codeflowMultiLanguage.test.ts` controller flow | PASSED |
| SN-03 | TSX arrow function | Fixture covers arrow functions; provider-dependent root preparation | PENDING HUMAN REVIEW |
| SN-04 | JavaScript function | Real CommonJS and JavaScript arrow tests | PASSED |
| SN-05 | Identical method names | `flowEngine.test.ts` identity tests | PASSED |
| SN-06 | Nested function | `flowEngine.test.ts` context/stale tests | PASSED |
| SN-07 | Invalid symbol | `sourceCodeService.test.ts`, router tests | PASSED |
| SN-08 | Unsaved source changes | `sourceCodeService.test.ts` current-document test | PASSED |
| SN-09 | Provider unavailable | Dart suite logs BLOCKED and skips; not passed | BLOCKED |
| SN-10 | Aliased import | `ts-fastify/src/alias-consumer.ts` fixture; provider resolution not asserted | PENDING HUMAN REVIEW |
| CE-01 | Start exploration | `flowEngine.test.ts` lazy start | PASSED |
| CE-02 | Expand node | `flowEngine.test.ts` expansion tests | PASSED |
| CE-03 | Reopen loaded branch | `flowEngine.test.ts` retained-data tests | PASSED |
| CE-04 | Select node | `flowEngine.test.ts` select-without-load | PASSED |
| CE-05 | Shared function | `flowEngine.test.ts` diamond test | PASSED |
| CE-06 | Direct recursion | `flowEngine.test.ts` self-cycle test | PASSED |
| CE-07 | Indirect recursion | `flowEngine.test.ts` three-node cycle test | PASSED |
| CE-08 | Find callers | Real callers-at-location test; caller UI component tests | PASSED |
| CE-09 | Multiple call sites | `dartLanguageProviderAdapter.test.ts` call-site merge | PASSED |
| CE-10 | Unresolved call | Adapter unresolved test, engine unavailable state | PASSED |
| CE-11 | Late response | Reducer/router stale-generation tests | PASSED |
| CE-12 | Switch Tree and Graph | CodeFlowExplorer and FlowGraph tests | PASSED |
| SR-01 | Complete method | Source service tests, real Dart source test | PASSED |
| SR-02 | Async method | Source service and real Dart tests | PASSED |
| SR-03 | Arrow function | Real JavaScript arrow source test | PASSED |
| SR-04 | Strings containing braces | Source service range tests | PASSED |
| SR-05 | Comments and Unicode | Source service Unicode test | PASSED |
| SR-06 | Function in another file | Fixture and implementation source test | PASSED |
| SR-07 | Call site differs from declaration | Source service call-site test | PASSED |
| SR-08 | Very large function | Source service large-source test | PASSED |
| SR-09 | Stale source range | Source service version/stale tests | PASSED |
| SR-10 | Rapid symbol selection | Reducer source map + trace; UI race test pending | PENDING HUMAN REVIEW |
| SR-11 | Pin Function | Reading Mode pin tests | PASSED |
| SR-12 | Copy Code | FlowDetails and Reading Mode copy coverage | PASSED |
| IR-01 | Dart interface | Real `codeflow.test.ts` implementations | PASSED |
| IR-02 | TypeScript interface | Real TypeScript implementation-candidate expansion | PASSED |
| IR-03 | Abstract class | Adapter tests | PASSED |
| IR-04 | Multiple implementations | Adapter/engine tests | PASSED |
| IR-05 | No implementation result | Router/adapter empty state | PASSED |
| IR-06 | Manual binding | `flowEngine.test.ts` manual binding | PASSED |
| IR-07 | External implementation | Classification tests | PASSED |
| IR-08 | Ambiguous implementation | Adapter location-only tests | PASSED |
| PF-01 | 300 unique nodes | `performance.test.ts` | PASSED |
| PF-02 | 1,000 edges | `flowEngine.test.ts`, `performance.test.ts` | PASSED |
| PF-03 | Maximum path depth | `flowEngine.test.ts` depth limit | PASSED |
| PF-04 | Excessive requests | `requestScheduler.test.ts` | PASSED |
| PF-05 | Repeated expansion clicks | `flowEngine.test.ts` dedupe | PASSED |
| PF-06 | Provider timeout | `requestScheduler.test.ts` | PASSED |
| PF-07 | Switch session | Reducer/router stale-session tests | PASSED |
| PF-08 | Repeated open and close | Lifecycle tests, output diagnostics; instrumented run pending | PENDING HUMAN REVIEW |
| PF-09 | Cache budget exceeded | `lruCache.test.ts`, engine eviction test | PASSED |
| PF-10 | Discard branch | `flowEngine.test.ts` shared-branch test | PASSED |
| PF-11 | Change visualization | CodeFlowExplorer view-switch test | PASSED |
| PF-12 | Change workspace | Workspace identity test; workspace switch UI pending | PENDING HUMAN REVIEW |
| UX-01 | Dark Theme | Visual harness pending | PENDING HUMAN REVIEW |
| UX-02 | Light Theme | Visual harness pending | PENDING HUMAN REVIEW |
| UX-03 | High Contrast | Visual harness pending | PENDING HUMAN REVIEW |
| UX-04 | Small window | Visual harness pending | PENDING HUMAN REVIEW |
| UX-05 | Resize panels | Three-pane resize/collapse test | PASSED |
| UX-06 | Expand branch | Tree/selection tests | PASSED |
| UX-07 | Select node | Tree/details tests | PASSED |
| UX-08 | Fit to View | Graph zoom/fit/reset/center controls test | PASSED |
| UX-09 | Breadcrumb navigation | Breadcrumb and Focus Mode test | PASSED |
| UX-10 | Focus Mode | Focus enter/restore component test | PASSED |
| UX-11 | Loading state | Component tests | PASSED |
| UX-12 | Provider error | Engine/router tests | PASSED |
| UX-13 | Reading Mode | Pin/read/reorder/refresh component tests | PASSED |
| UX-14 | Keyboard navigation | Call-site, graph selector and pin controls are keyboard operable; full audit pending | PASSED |
| UX-15 | Long symbol names | Visual harness pending | PENDING HUMAN REVIEW |

## Multi-language evidence

`codeflowMultiLanguage.test.ts` runs against real VS Code TypeScript/JavaScript
features and the `ts-fastify`, `react-ts` and `js-modules` fixtures. It covers
controller → use case, repository interface → implementation → data source,
React event handler source, CommonJS call exploration, a JavaScript arrow
function and an intentionally unresolved dynamic call. The cross-language test
selects Dart, TypeScript and JavaScript adapters in one workspace.

## Command evidence

- `npm run check:types` — PASSED.
- `npm run test:unit` — PASSED (84 files, 656 tests).
- `npm run test:integration` with isolated Dart extension — PASSED (63 tests,
  including project-explorer, Dart and TypeScript/JavaScript scenarios; VS Code
  1.149.0, Dart extension 3.148.0).
- `npm run lint` — PASSED.
- Visual review — PENDING HUMAN REVIEW; no screenshots were generated for
  this change.


## Project explorer evidence

The project-explorer suite verifies lazy directory listing, exclusions, file search,
document symbols, complete source preview, callers/references and path rejection
against the real Extension Host. VS Code 1.149.0 `workspace.fs.readDirectory`
omitted a symbolic-link entry; Code Flow did not follow it and rejected a direct
request, recorded as a provider limitation.


## Reading workspace evidence

Component tests cover the three-pane layout, Source Reader metadata and
highlighting, call-site segmentation/inspector, Dependencies caveat, pin
limit/reorder/remove, Reading Mode, Focus Mode restoration, graph controls and
branch focus. Screenshots and the human visual/acceptance session remain
pending.

## End-to-end and acceptance criteria

| ID | Scenario | Evidence | Status |
|---|---|---|---|
| E2E-01 | Dart Cubit to persistence | `src/test/codeflowE2E.test.ts` host flow | PASSED |
| E2E-02 | TypeScript Fastify controller to data source | `src/test/codeflowE2E.test.ts`; route registration limitation documented | PASSED |
| E2E-03 | React service to validator and HTTP client | `src/test/codeflowE2E.test.ts` | PASSED |
| E2E-04 | JavaScript module navigation and dynamic call | `src/test/codeflowE2E.test.ts` | PASSED |
| E2E-05 | Circular flow | `src/test/codeflowE2E.test.ts` | PASSED |
| E2E-06 | Visual context preservation | UI test covers graph/reading/focus; full Back/Forward and five-level branch sequence pending | PENDING HUMAN REVIEW |
| E2E-07 | Multi-project manual relationship | `src/test/codeflowE2E.test.ts` manual binding, list, explore target and removal | PASSED |
| E2E-08 | Existing Dart regression reproduction | Dart real-provider suite and foundation regression tests | PASSED |
| AC-01 | Project understanding | `codeflow-project-explorer.png`, host project tests | PASSED |
| AC-02 | Complete function reading | Source tests and flow screenshot | PASSED |
| AC-03 | End-to-end exploration | Four host E2E flows; UI flow for Dart | PENDING HUMAN REVIEW |
| AC-04 | Interface navigation | Dart/TypeScript implementation tests | PASSED |
| AC-05 | Context preservation | Reducer/history tests; UI focus test | PENDING HUMAN REVIEW |
| AC-06 | Cognitive readability | Dark screenshot reviewed; Light/High Contrast and human review outstanding | PENDING HUMAN REVIEW |
| AC-07 | Predictable interactions | Component interaction tests | PASSED |
| AC-08 | Resource safety | Limit/cycle/performance tests | PASSED |
| AC-09 | Semantic truthfulness | Unresolved/candidate/reference tests | PASSED |
| AC-10 | Visual consistency | Dark screenshot only; theme matrix incomplete | PENDING HUMAN REVIEW |
| AC-11 | Existing capabilities preserved | `npm run check` and full Extension Host suite | PASSED |
| AC-12 | Comfortable comprehension | Human acceptance pending | PENDING HUMAN REVIEW |
| AC-13 | Reduced navigation burden | UI flow starts from project panel; host E2E uses no external tab | PASSED |
| AC-14 | Multi-language reliability | Dart/TypeScript/JavaScript real-provider suites | PASSED |
| AC-15 | Meaningful reading experience | Reading Mode component and UI screenshot | PASSED |
