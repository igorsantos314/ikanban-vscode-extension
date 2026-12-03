# Design

## Context

See `proposal.md` for motivation and the three capability specs for the behavior contract. iKanban already has a `yaml` dependency, a `WorkspaceFileSystem` port, a `YamlFileStore`, a language-aware Code Flow project/source layer, Zod validation schemas and an isolated test-fixture layout. This change adds a read-only business-flow document layer beside those mechanisms; it does not add graph rendering or a webview.

The current repository has no `.ikanban/business-flows` convention, no canonical business-flow schema and no Agent Skill for business flows. The existing board YAML schemas are unrelated and SHALL NOT be extended with business-flow fields.

## Goals / Non-Goals

**Goals:**

- Make the YAML contract, canonical schemas and validation rules stable before any engine or UI work.
- Keep discovery and validation lazy, bounded and safe against hostile YAML and paths.
- Make one schema source serve the extension, the future Agent Skill and the shipped examples.
- Provide fixtures and ground truth that later changes can reuse unchanged.

**Non-Goals:**

- Graph normalization, subflow expansion, cycle handling, caches or sessions (next change).
- Flow Library, canvas, Node Inspector or visual language (third change).
- Agent Skill content or installation commands (fourth change).
- End-to-end UI automation, screenshots, performance or human acceptance (fifth change).
- A visual YAML editor, executable workflows, BPMN 2.0 compatibility or LLM integration.

## Decisions

### 1. Zod is the executable contract; generated JSON Schema is the portable asset

Define root and subflow schemas with Zod in the extension, using the installed Zod 4 `z.toJSONSchema()` capability. A build script generates `flow.schema.json` and `subflow.schema.json` into the shared schema asset directory. The generated JSON Schema files are committed, packaged with the extension and later copied into the Agent Skill package. Tests validate the shipped examples against the generated schemas.

Alternatives considered: hand-maintaining JSON Schema and a separate TypeScript validator (drift risk), adding Ajv as a second validation runtime (extra dependency and duplicate error model), and treating TypeScript types as the contract (not portable to agents). Zod is already used by the board and keeps one structural source.

### 2. Discovery reads directory names and root metadata only

`BusinessFlowDiscovery` lists immediate child directories of `.ikanban/business-flows` with `workspace.fs.readDirectory`, then reads only `<flow>/flow.yaml` metadata for the library entry. It never walks `subflows/`. A per-entry parse failure becomes an invalid library entry, not a failed discovery. The list is capped by the centralized limit and cached with invalidation on flow-file changes.

Alternatives considered: a recursive `findFiles('**/*.yaml')` (expensive and parses unrelated drafts), a global index (another persistence mechanism to keep consistent), and eager parsing of every flow (unbounded activation cost).

### 3. One read-only document loader reuses the existing filesystem boundary

`BusinessFlowDocumentStore` reads one YAML document through the existing `WorkspaceFileSystem` port, enforces the 256 KiB limit before decoding, rejects invalid UTF-8, and returns `{ identity, raw, schemaVersion }`. It reuses the path-containment rules already established for Code Flow and does not use the board `YamlFileStore` write path. Document identity is `(workspaceId, flowId, relativeDocumentPath)`.

Alternatives considered: writing a second filesystem abstraction (duplication) and using Node `fs` directly (bypasses VS Code remote/workspace boundaries).

### 4. Parsing is hardened before schema validation

Use `yaml.parse` with duplicate-key rejection, an empty custom-tag allowlist, an explicit alias count and a document size check. Reject unsupported tags, non-string mapping keys that would be unsafe after normalization, and excessive nesting. Normalize into plain objects with `Object.create(null)` or explicit own-property checks so special keys cannot pollute prototypes. Parsing errors carry a line/column where the parser provides one.

Alternatives considered: `js-yaml` (would add a second parser) and `eval`-based conversion (unacceptable).

### 5. Validation is a pipeline with separate structural and semantic phases

`validateBusinessFlow(document)` runs:

1. document size and parse checks;
2. structural Zod/schema checks;
3. semantic graph checks (entry node, edge endpoints, outcomes, decision branches, duplicate connections, reachability or documented non-termination);
4. subflow reference and inclusion-cycle checks when requested;
5. result classification `passed | warning | failed | blocked`.

Structural errors stop before semantic checks that would be meaningless. Warnings do not block display. The result carries file identity, schema version, error/warning counts and source locations.

Alternatives considered: one monolithic validator (poor diagnostics and hard to test) and rendering-first validation (unsafe and cannot isolate failures).

### 6. Lazy root validation and bounded complete-flow traversal

Opening a flow validates only its root document. Expanding a subprocess validates only that document. **Validate Complete Flow** runs an iterative queue with a visited set keyed by canonical document identity, a depth limit, a document-count limit and a cancellation token. It does not retain parsed descendants after each step and does not run on file changes automatically.

Alternatives considered: recursive validation (stack risk), automatic validation on every save (unbounded work) and a persistent validation index (stale state and another cache).

### 7. Source references are validated as shapes and paths here; symbol resolution is on demand

This change validates the source-reference shape, language, workspace-relative path and containment. It records the reference state as `unchecked` until an on-demand resolver checks it. The resolver will reuse Code Flow's document-symbol and workspace services in the UI change; this change defines the contract and tests path containment, ambiguity and missing-file states with fakes.

Alternatives considered: resolving every symbol during document load (slow, provider-dependent and unnecessary for the library) and trusting arbitrary paths (security failure).

### 8. Fixtures live with the existing Code Flow workspaces

Add `.ikanban/business-flows/` trees to the existing `dart-flow`, `ts-fastify`, `react-ts` and `js-modules` fixtures. Add an `invalid-flows` fixture for syntax, duplicate-ID, dangling-edge, unsupported-version, alias, traversal and oversized cases. Hand-author `EXPECTED.md` files; never generate them from the validator under test.

Alternatives considered: new unrelated fixture roots (duplicates source and diverges from later E2E scenarios) and inline YAML strings in every test (no realistic file layout).

### 9. The QA matrix starts as a living contract

Create `docs/business-flow/qa-matrix.md` with stable IDs from the feature specification (`YV-*`, `LL-*`, `UX-*`, `UP-*`, `SK-*`, `SP-*`, `E2E-*`, `AC-*`). This change fills only its rows and marks later rows `PENDING`; later changes update their own rows. A result script rejects missing results and never converts skipped or blocked into passed.

Alternatives considered: writing the full matrix only at the end (creates renumbering and lost traceability) and omitting IDs until implementation (breaks cross-change references).

## Risks / Trade-offs

- **Zod-to-JSON-Schema output differs from hand-written expectations** → keep generation deterministic, commit the generated files, validate examples in tests and document the generated status in the schema header.
- **YAML parser options are not enough to stop every alias bomb** → combine size, alias-count, nesting and parse-time limits; add malicious fixtures.
- **Zod error paths may be less user-friendly than YAML line numbers** → map structural errors to the nearest YAML node location and keep parser errors line-aware; tests assert actionable text.
- **Schema changes break existing example flows** → version the schema, keep `schemaVersion: 1` fixtures in tests and add a compatibility test for unsupported versions.
- **Discovery can still read many root files** → cap the directory entries and parse root metadata only; do not read subflows.
- **Source-reference resolution is intentionally deferred** → mark it `unchecked` and do not claim a reference is valid because the file exists.

## Migration Plan

No persisted data exists yet. Add the new directory convention and schemas additively. Existing board and Code Flow files are untouched. If a future schema version appears, the validator reports incompatibility and the Agent Skill documents migration; no automatic rewrite is performed.

## Open Questions

None. The contract decisions that affect later changes (one canonical schema, deferred symbol resolution, read-only document layer) are fixed here.
