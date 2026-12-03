# Tasks

## 1. Storage, discovery and references

- [ ] 1.1 Add shared business-flow identifiers and DTOs for flow ID, document identity, node/edge type and schema version; verify type-level and runtime ID-validation tests pass.
- [ ] 1.2 Add the `.ikanban/business-flows/<flow-id>/flow.yaml` and `subflows/` layout constants and flow-ID rules; verify tests reject empty, absolute and traversal-like IDs.
- [ ] 1.3 Implement `BusinessFlowDiscovery` over the existing workspace filesystem port, listing immediate directories and root metadata only; verify tests cover valid flows, malformed-flow isolation, nested files not listed and the entry cap.
- [ ] 1.4 Implement a read-only `BusinessFlowDocumentStore` with the 256 KiB pre-decode limit, UTF-8 rejection and workspace/flow containment; verify tests cover valid reads, oversized files, invalid UTF-8, traversal and files outside the flow directory.
- [ ] 1.5 Add the portable source-reference contract for Dart, TypeScript, JavaScript, TSX and JSX, including workspace ID, relative file, owner, symbol, optional 1-based line hint and reference-state union; verify tests reject absolute paths and accept each supported language.
- [ ] 1.6 Add subflow-reference containment and canonical document identity; verify tests reject absolute paths, `..` escape, unsupported schemes and symbolic-link escape.
- [ ] 1.7 Add the schema/extension/skill version descriptors without introducing a fourth independent version source; verify compatibility helpers and tests for supported and unsupported versions.

## 2. YAML domain-specific language and canonical schema

- [ ] 2.1 Define the root-flow Zod schema for `schemaVersion`, `id`, `title`, `description`, `language`, `tags`, `entryNode`, `analysis`, `nodes` and `edges`; verify required, optional and type-error tests pass.
- [ ] 2.2 Define all twelve node types and their type-specific optional fields (source, details, inputs, outputs, responsibilities, business rules, error conditions, outcomes, subflow, evidence); verify one valid and one invalid test per node type.
- [ ] 2.3 Define all eleven edge types and their optional label, condition, outcome, source, evidence and explanation fields; verify tests distinguish `call`, `conditional`, `failure`, `exception`, `loop`, `manual` and `inferred`.
- [ ] 2.4 Define the subflow document schema with `parentNode`, `entryNode`, nodes, edges and outcomes; verify parent/child outcome-compatibility tests pass.
- [ ] 2.5 Add evidence classification (`source`, `inferred`, `manual`, `unresolved`) and analysis `kind`, `coverage` and `limitations`; verify tests reject an unsupported evidence value and accept partial coverage.
- [ ] 2.6 Add a deterministic `z.toJSONSchema()` generation script that writes `flow.schema.json` and `subflow.schema.json` into the shared schema asset directory; verify the committed files match regeneration and contain the supported version.
- [ ] 2.7 Validate the shipped Dart, TypeScript, React and JavaScript examples against the generated schemas in a test; verify a deliberately invalid example fails with an actionable message.
- [ ] 2.8 Add unsupported-schema-version handling and migration guidance text; verify no automatic rewrite occurs and the diagnostic names the supported version.

## 3. Safe parsing and normalization

- [ ] 3.1 Configure the existing `yaml` parser to reject duplicate keys, unsupported tags and unsafe constructs; verify tests for duplicate keys, custom tags and executable tags.
- [ ] 3.2 Add document-size, nesting and alias/anchor limits before and during parsing; verify oversized, deeply nested and alias-expansion fixtures are rejected with resource errors.
- [ ] 3.3 Normalize parsed data into safe plain objects and reject unsafe special keys; verify a prototype-pollution fixture cannot modify object or global prototypes.
- [ ] 3.4 Map parser and structural errors to file, line and node locations where available; verify diagnostics name the file, category, line and a suggested correction.
- [ ] 3.5 Add an invalid-UTF-8 and non-string-key test matrix; verify each failure is controlled and no partial graph is produced.

## 4. Structural and semantic validation

- [ ] 4.1 Implement the structural validation phase with error and warning codes; verify missing fields, wrong types, unsupported node/edge types and oversized arrays are reported without throwing.
- [ ] 4.2 Implement duplicate node-ID, edge-ID and source-ID checks; verify the diagnostic identifies every duplicate occurrence.
- [ ] 4.3 Implement entry-node, edge-origin and edge-destination checks; verify missing entry, dangling source and dangling destination tests pass.
- [ ] 4.4 Implement terminal-outcome reachability and explicit non-termination handling; verify an unreachable outcome fails and a documented non-terminating flow passes.
- [ ] 4.5 Implement decision-branch, transition-outcome and prohibited duplicate-connection checks; verify invalid branches and duplicate connections are rejected.
- [ ] 4.6 Implement subflow outcome compatibility and inclusion-cycle detection; verify valid outcomes pass, mismatches fail and A→B→A is blocked.
- [ ] 4.7 Verify legitimate execution loops (self-recursion, retry, longer cycles) are accepted and represented without being treated as inclusion cycles.
- [ ] 4.8 Implement the validation-result model (`passed`, `warning`, `failed`, `blocked`) with error/warning counts and document identity; verify skipped or unavailable validation is never classified passed.

## 5. Lazy and complete validation

- [ ] 5.1 Implement root-only validation on open and child-only validation on explicit subflow expansion; verify no subflow file is read for the root overview.
- [ ] 5.2 Implement bounded iterative **Validate Complete Flow** with a visited set, depth/document limits and cancellation; verify cancellation stops reads and reports partial results.
- [ ] 5.3 Implement lazy-cache invalidation for one changed document without validating every flow; verify an unrelated flow change does not read the current flow's subflows.
- [ ] 5.4 Add the centralized business-flow limits configuration (session, nodes, edges, depth, file size, concurrency, queue, cache entries, cache budget and history) and tests for each boundary.
- [ ] 5.5 Implement diagnostics with **Open YAML** and **Retry** actions and the stale-last-valid representation rule; verify an invalid intermediate update preserves and marks the previous valid document.
- [ ] 5.6 Add workspace-trust and path-containment checks before any read; verify untrusted, outside-workspace and symbolic-link cases are rejected.
- [ ] 5.7 Add a headless validation command and script `validate:businessflows` that reports file, status and codes; verify it exits non-zero for failed documents and never converts blocked to passed.

## 6. Fixtures and independent ground truth

- [ ] 6.1 Add `.ikanban/business-flows` trees to the existing Dart, TypeScript/Fastify, React and JavaScript fixtures; verify each root flow and at least one subflow validate.
- [ ] 6.2 Add error-handling, circular-execution and large-nested business-flow fixtures covering success, failure, exception and unresolved paths; verify the expected outcomes and limits.
- [ ] 6.3 Add invalid fixtures for syntax errors, duplicate IDs, dangling edges, unsupported schema versions, alias expansion, path traversal and oversized files; verify each produces its intended diagnostic code.
- [ ] 6.4 Hand-author `EXPECTED.md` ground truth for every valid fixture, including node/edge counts, entry and terminal outcomes, known limitations and expected warning counts; verify the files are not generated by the validator.
- [ ] 6.5 Add a fixture test that every valid example passes schema validation and every invalid example fails with the expected code; verify the test does not call the generator to derive expectations.

## 7. QA matrix and documentation

- [ ] 7.1 Create `docs/business-flow/qa-matrix.md` with stable IDs for `YV-01..14`, `LL-01..12`, `UX-01..13`, `UP-01..08`, `SK-01..11`, `SP-01..10`, `E2E-01..07` and `AC-01..16`, marking rows owned by later changes as pending.
- [ ] 7.2 Add `scripts/business-flow-report.mjs` to summarize results and reject missing or invalid classifications; verify a missing result and a skipped-mandatory row fail the report.
- [ ] 7.3 Document the YAML format, node/edge vocabulary, source-reference rules, evidence rules and validation codes under `docs/business-flow/`; verify every documented example is schema-valid.
- [ ] 7.4 Document the five-change sequence and explicitly state that this change does not depend on `code-flow-instrumented-validation`; verify the dependency note matches the proposal.
- [ ] 7.5 Update the README feature list and command documentation only where this change adds user-visible discovery or validation behavior; verify no claim of rendering, skill installation or acceptance is made.

## 8. Verification

- [ ] 8.1 Run `npm run check` and fix all type, lint and unit failures; record the actual counts.
- [ ] 8.2 Run the schema generation, example-validation and `validate:businessflows` scripts; record actual outputs and any blocked cases.
- [ ] 8.3 Run the security fixtures (duplicate keys, executable tags, aliases, oversized files, traversal, symbolic links, prototype pollution) and record results without marking blocked cases passed.
- [ ] 8.4 Review the change against the three capability specs and record unimplemented or deferred behavior as pending for the next change, not as complete.
