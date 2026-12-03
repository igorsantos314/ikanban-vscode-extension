# Proposal

## Why

A parser test, a component test or a screenshot does not prove that a developer can understand a real feature. Business Flow Explorer needs real-extension execution, real webview interaction, independent fixtures, measured performance, security checks, packaging verification, reviewed visual evidence and a human comprehension session. Without that evidence the feature could appear complete while being unusable or semantically misleading.

This is the fifth and final change in the sequence. It depends on `business-flow-schema`, `business-flow-engine`, `business-flow-explorer-ui` and `business-flow-agent-skill` being complete. It does not depend on the still-pending `code-flow-instrumented-validation` change; it may reuse generic ExTester/provider-test conventions already present in the repository, but it creates its own Business Flow fixtures, scenarios, evidence and acceptance records.

## What Changes

- Add or extend an isolated instrumented test environment with a pinned VS Code version, isolated user-data and extension directories, the official Dart extension for Dart scenarios, VS Code's built-in TypeScript/JavaScript providers, and Xvfb when no display is available. Do not install test dependencies into the developer's primary VS Code. Verify the primary environment is unchanged.
- Add provider/readiness detection based on observable responses with bounded polling and explicit timeouts. If a provider, display or installation capability is unavailable, classify the scenario BLOCKED or FAILED and record it; do not silently skip a mandatory scenario.
- Complete the QA matrix with traceability for `YV-01..14`, `LL-01..12`, `UX-01..13`, `UP-01..08`, `SK-01..11`, `SP-01..10`, `E2E-01..07` and `AC-01..16`. Every row SHALL link to the requirement/use case, the test or manual check, the environment, the actual result and the evidence location. Skipped or blocked SHALL never be converted to PASSED.
- Add instrumented end-to-end scenarios using real providers and the real extension interface:
  - E2E-01 Flutter payment: Cubit, use case, repository interface, concrete repository, DAO, validation, success, domain failure and unexpected exception.
  - E2E-02 Fastify request lifecycle: request, validation, authentication, controller, use case, repository, response, validation error, authorization failure, database exception and error mapping.
  - E2E-03 React interaction: event handler, service, HTTP request, response and UI state with loading, success and error paths.
  - E2E-04 large nested diagram: only the root loaded initially, only requested child files read, no recursive expansion, limits enforced, collapsed branches removed and the session responsive.
  - E2E-05 diagram update: valid YAML change refreshes the relevant content and preserves stable identities and selection; an invalid change keeps the last valid representation marked stale.
  - E2E-06 skill installation: isolated workspace, required directories and metadata, references, schemas, examples, version metadata, idempotent reinstall, older modified version and update protection.
  - E2E-07 skill generation and maintenance: deterministic fixture workflow for initial generation, a business-logic change, the documented update procedure, preserved stable IDs, updated error paths, unchanged unrelated files and schema-valid output. Include a real agent-assisted generation/update session in manual acceptance; do not claim model compliance without testing that session.
- Add instrumented webview automation for library search/selection, root overview, function/decision/error node selection, subprocess expansion and collapse, source display, inspector sections, graph rendering, interface/source resolution, focus/resize/narrow layouts, keyboard navigation, invalid/limit/stale states and the Code Flow handoff. Assert visible content, not only element existence.
- Capture the required screenshots: business-flow library, root diagram, function selected, decision selected, error path selected, collapsed subprocess, expanded subprocess, source code, large diagram, invalid YAML, Light theme, Dark theme, High Contrast theme, narrow window and Focus Mode. Inspect them and record the review status; if inspection is not possible, mark visual acceptance PENDING HUMAN REVIEW. Do not auto-approve updated snapshots. Capture before/after evidence for corrected visual defects.
- Measure provider/document-load duration and count, normalization, engine update, webview communication, render duration, loaded documents/nodes/edges, cache size, Extension Host memory and Webview memory when measurable. Run repeated open/select/expand/read/switch/close/reopen cycles and record retained-growth observations without declaring a leak from one fluctuation.
- Add security validation for path traversal, symbolic-link escape, malicious HTML descriptions, executable YAML tags, repeated diagram opening, repeated expansion clicks, large libraries, session close and rapid YAML changes.
- Add packaging and installation validation for VSIX skill assets, schema/example consistency, idempotence, modification protection, standalone export and OpenCode discovery. Classify an unavailable environment as BLOCKED.
- Produce the required reports: technical design summary, YAML specification, schema index, Agent Skill guide, update guide, examples, QA matrix, test report, visual report, performance report, installation guide, manual acceptance guide, code walkthrough and final classification.
- Provide a reproducible human acceptance session with a representative real feature and a 1–5 evaluation of clarity, navigation, visual comfort, context preservation, confidence and error identification. The agent SHALL NOT assign the human scores or approve human acceptance.
- Classify every mandatory criterion as PASSED, FAILED, BLOCKED or PENDING HUMAN REVIEW. If human acceptance is outstanding, state: **Implementation and automated validation completed. Human acceptance pending.** Do not declare final completion while a mandatory criterion is not PASSED.

## Capabilities

### New Capabilities

- `business-flow-instrumented-validation`: isolated real-extension harness, independent fixtures and ground truth, full QA matrix, instrumented E2E and webview scenarios, visual evidence, performance and security measurement, packaging verification, report set and human acceptance protocol.

### Modified Capabilities

- None. This change adds validation behavior and evidence without changing the product's externally observable Business Flow behavior.

## Impact

- **Test infrastructure**: new Business Flow provider/UI configurations, isolated VS Code and extension directories, Xvfb support, webview automation, screenshot capture and structured evidence artifacts.
- **Fixtures**: business-flow definitions added to Dart, Fastify, React and JavaScript workspaces, plus large-nested, update, invalid, security and installation fixtures.
- **Documentation**: `docs/business-flow/` report set, QA matrix, visual evidence index, performance report, installation guide and manual acceptance guide.
- **Dependencies**: evaluate any additional UI automation or visual comparison dependency for necessity, license, maintenance, vulnerabilities, size and compatibility; do not add a dependency that cannot automate the required scenario.
- **Security**: controlled fixtures only, no private source, no external transmission and no primary-environment modification.
- **Scope**: no production feature expansion. A defect discovered here is recorded and corrected with a regression test; do not weaken tests or change expectations to make incorrect behavior pass.
- **Acceptance**: automated evidence can be completed by the agent; human comprehension and comfort remain PENDING HUMAN REVIEW until the developer performs the session.
