# Tasks

## 1. Baseline reproduction and evidence

- [ ] 1.1 Record the current environment and provider inventory: VS Code version, installed extensions, Dart extension/SDK presence, and whether `.vscode-test` contains `Dart-Code.dart-code`; write the result to the change report instead of assuming provider availability.
- [ ] 1.2 Reproduce the existing Dart scenarios in an isolated Extension Host (method name, method body, call site, search, expand, source, implementations, recursion) and capture the observed behavior, including skipped tests and any missing provider commands.
- [ ] 1.3 Create failing regression tests for every reproduced defect listed in `proposal.md` before changing implementation: synthetic handle expansion, stale-child merge, range/selection confusion, call-site source, candidate metadata, graph cycle/orphan projection, selection after discard and render completion.
- [ ] 1.4 Write the hand-authored expected-results document for the Dart fixture (symbols, direct calls, implementations, cycles, source ranges and known limitations) and make the tests read it; do not generate expectations from the engine.

## 2. Provider handles and candidate resolution

- [ ] 2.1 Extend the provider port so a symbol can carry an opaque native handle and the engine never serializes it; add unit tests proving handles survive normalization and are absent from webview DTOs.
- [ ] 2.2 Change the Dart adapter so `outgoingCalls` uses the retained `CallHierarchyItem` unchanged and `prepare` preserves every provider property needed by later commands; test with the real provider and with a fake provider that rejects synthesized items.
- [ ] 2.3 Resolve implementation candidates to real declarations: call `prepareCallHierarchy` at the candidate location, map the returned item, and fall back to a location-only candidate when resolution fails; add tests for resolved and location-only candidates.
- [ ] 2.4 Resolve implementation locations against document symbols to obtain owner, kind and declaration range when available; add tests for concrete class methods and ambiguous/duplicate locations.
- [ ] 2.5 Surface an explicit unresolved-call state when a candidate cannot be prepared, and verify that expanding it does not throw or mutate the graph.

## 3. Identity, source, stale state and limits

- [ ] 3.1 Replace the symbol key with workspace + normalized URI + kind + declaration selection range + qualified identity; update node ids and cache keys, and add tests for same-line declarations, same names in different owners and same paths in different workspaces.
- [ ] 3.2 Add document version, requested range and resolved range to the source result; revalidate the range against the current document and re-resolve from document symbols before reading; add tests for stale ranges, call-site nodes and unsaved edits.
- [ ] 3.3 Make re-expansion of a stale node replace its direct children while preserving shared descendants; add a test where a call disappears, a call is added and a direct child is shared by another path.
- [ ] 3.4 Repair selection when a discarded branch contains the selected occurrence; add a test for discard of the selected node and of an ancestor of the selected node.
- [ ] 3.5 Preflight node, edge and occurrence budgets before insertion and remove the temporary-overflow-then-delete path; add tests for exact node, edge and occurrence boundaries and assert no dangling references.
- [ ] 3.6 Scope caches by workspace identity and verify cache hits, misses and invalidation after a document change; ensure disposal clears session-owned diagnostics and navigation history.

## 4. Projection and webview correctness

- [ ] 4.1 Add a deterministic occurrence order derived from provider result order with a symbol-key tie-breaker, and sort tree siblings by it; add a test that reloading the same result produces the same order.
- [ ] 4.2 Build the graph from occurrences, including cycle markers and occurrence selection; exclude unbound implementation candidates; keep the root visible under filters with an explanation; add graph tests for self-cycle, indirect cycle, diamond sharing, candidates and filtered root.
- [ ] 4.3 Preserve selected occurrence, expanded branches and node positions across incremental patches and view switches; add tests for selection survival and position stability.
- [ ] 4.4 Distinguish hidden-by-filter from no-provider-result in the tree and details panel; add empty-state tests.
- [ ] 4.5 Emit a render-completion signal after a patch is applied and make the webview fall back to the nearest retained ancestor when the selected occurrence is removed; add tests for both.

## 5. Diagnostics and trace correlation

- [ ] 5.1 Add the typed diagnostics contract, bounded ring buffer and event categories from the spec; unit-test retention, metadata and the no-source-body rule.
- [ ] 5.2 Inject the diagnostics sink into the router, engine, source service and adapter, and emit request, completion, failure, timeout, cache and discarded-response events with request and generation identifiers.
- [ ] 5.3 Propagate the request identifier through the patch and add a webview render-completion message; verify a full trace from request to render in a host-chain test.
- [ ] 5.4 Expose the local diagnostics view through the iKanban output channel with loaded nodes/edges, active and pending requests, cache entries/size, latest provider summary and latest error; add a host test.
- [ ] 5.5 Add trace assertions to the regression tests so every reproduced defect is linked to an observable event.

## 6. Real-provider verification

- [ ] 6.1 Configure the isolated Extension Host to install/activate `Dart-Code.dart-code` and use an isolated extensions directory; document the VS Code version and provider versions in the report.
- [ ] 6.2 Replace unconditional skips in the Dart suite with an explicit BLOCKED classification when the extension or SDK is unavailable, and fail clearly when a provider command is missing.
- [ ] 6.3 Execute the real Dart scenarios from task 1.2, including complete source, direct calls, one/multiple implementations, recursion and a call-site entry; capture provider request traces and results.
- [ ] 6.4 Re-run the regression suite after each correction and record before/after evidence in the change report.

## 7. Documentation and final verification

- [ ] 7.1 Update `README.md`, `docs/code-flow-poc.md` and the change report with the corrected behavior, the real-provider status and the explicit limitations.
- [ ] 7.2 Run `npm run check` (types, lint, unit tests) and fix all failures.
- [ ] 7.3 Run `npm run test:integration` with the isolated Dart environment and record passed, failed and blocked scenarios.
- [ ] 7.4 Perform a manual visual pass of the tree, graph, source reader, cycles, candidates and error states; record the evidence location or state why visual review is pending.
- [ ] 7.5 Update the QA matrix rows covered by this change with PASSED, FAILED, BLOCKED or PENDING HUMAN REVIEW; do not mark blocked or skipped scenarios as passed.
