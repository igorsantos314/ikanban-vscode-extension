# Tasks

## 1. Skill package and metadata

- [ ] 1.1 Create `skills/ikanban-business-flow/SKILL.md` with portable frontmatter (`name`, `description`, `metadata.version`, `metadata.schema-version`) and concise routing instructions; verify the file parses as valid frontmatter and contains no model-specific tool names.
- [ ] 1.2 Add `references/yaml-format.md`, `generation-guide.md`, `update-guide.md`, `node-types.md`, `validation-rules.md` and `architecture-patterns.md`; verify each is linked from `SKILL.md` and can be loaded independently.
- [ ] 1.3 Add `assets/flow.schema.json` and `assets/subflow.schema.json` as build outputs from the canonical schema change; verify hashes match the extension assets.
- [ ] 1.4 Add realistic Flutter, Fastify, React and error-handling examples under `assets/examples/`; verify every example validates against the canonical schema.
- [ ] 1.5 Add a generated `manifest.json` with skill version, schema version and per-file SHA-256 hashes; verify regeneration is deterministic and a changed file changes only its hash.

## 2. Skill workflows

- [ ] 2.1 Document **Generate Flow** with scope, source inspection, evidence, 8-to-20-node overview, meaningful decomposition, stable IDs, validation and an honest completion report; verify a fixture workflow produces a schema-valid flow.
- [ ] 2.2 Document **Update Flow** with locate/inspect/change-detection/impact/stable-identity/minimal-change/relationship-validation/report steps; verify the guide explicitly forbids automatic full regeneration and stylistic renaming.
- [ ] 2.3 Document **Validate Flow** for structural, semantic and source-reference checks and explicit blocked/unresolved results; verify the guide matches the extension validation codes.
- [ ] 2.4 Document **Explain Flow** as a read-only explanation from YAML and source unless the developer explicitly requests a change; verify the guide does not instruct edits during explanation.
- [ ] 2.5 Document evidence classification and semantic honesty rules for source, inferred, manual, unresolved, async, callbacks, unhandled errors and intended versus implemented behavior; verify the rules appear in the skill and validation reference.
- [ ] 2.6 Document Flutter, Fastify, React and cross-project architecture guidance for Dart, TypeScript and JavaScript; verify each architecture has a worked example or a fixture-backed walkthrough.
- [ ] 2.7 Document the skill's default write scope and prohibited actions (application source edits, command execution, external transmission); verify the default-scope statement appears before the generation workflow.

## 3. Installation service

- [ ] 3.1 Implement manifest reading, version parsing and per-file hash comparison; verify current, older, modified, missing-manifest and malformed-manifest cases.
- [ ] 3.2 Implement destination resolution for project `.agents/skills`, project `.opencode/skills` and explicit global locations; verify platform-independent joins and rejection of traversal/symlink escapes.
- [ ] 3.3 Implement first installation with atomic writes and actionable failure reporting; verify no partial tree is presented as installed.
- [ ] 3.4 Implement the update/preserve/cancel decision flow with version and modification information; verify preserve and cancel write nothing and update creates a backup.
- [ ] 3.5 Implement idempotent reinstall; verify identical content performs no writes and reports current.
- [ ] 3.6 Verify installation modifies only `ikanban-business-flow/` and leaves the board skill, other skills and unrelated files byte-identical.
- [ ] 3.7 Implement standalone export to a user-selected folder; verify the exported package contains every required file and works without the extension.

## 4. Commands, UI and packaging

- [ ] 4.1 Add the four commands **Install**, **Update**, **Open** and **Export** with destination selection and output reporting; verify each command is registered and testable with injected adapters.
- [ ] 4.2 Wire the Flow Library empty state and install/update actions to the same commands; verify the UI does not duplicate installation logic.
- [ ] 4.3 Add a build step that copies the canonical skill to `resources/skills/ikanban-business-flow/` and generates the packaged manifest; verify the packaged copy matches the source.
- [ ] 4.4 Update `.vscodeignore`/packaging configuration so all required skill assets are included and local caches are excluded; verify the packaged file list.
- [ ] 4.5 Add a VSIX inspection test that fails when `SKILL.md`, any reference, either schema or any example is missing or has a broken relative path.
- [ ] 4.6 Add a version-compatibility report covering extension, skill and schema versions; verify an incompatible installed skill produces a diagnostic and no automatic migration.

## 5. Tests and verification

- [ ] 5.1 Add isolated installation tests for both project destinations, first install, reinstall, older version, modified version, cancel and backup; verify each expected outcome.
- [ ] 5.2 Add an isolated OpenCode discovery test that installs into a temporary configuration and asserts the discovery path and metadata; classify an unavailable environment as blocked, not passed.
- [ ] 5.3 Add a standalone-export test that validates the exported package's schemas and examples; verify no extension runtime is needed.
- [ ] 5.4 Add a content test that every skill reference uses English, no absolute machine paths and no unsupported node/edge type; verify the check fails on a seeded violation.
- [ ] 5.5 Add a packaging test for the board skill and Business Flow skill coexistence; verify both are present and neither is overwritten.
- [ ] 5.6 Run `npm run check`, the skill/installation suites and the packaging check; record actual results and any blocked environment.
