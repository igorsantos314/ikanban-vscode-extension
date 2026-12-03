# Proposal

## Why

Business Flow Explorer is designed for AI-assisted documentation, but external agents need a portable, provider-neutral contract that teaches them how to generate, update, validate and explain YAML flows from actual source. Without a dedicated Agent Skill and a safe distribution mechanism, users would have to locate files inside the VSIX, copy them manually or rely on undocumented prompts, and AI-generated flows would drift from the canonical schema.

This is the fourth of five sequential changes. It depends on `business-flow-schema` for the canonical contract and on `business-flow-explorer-ui` for the library's install/update entry point. It does not depend on the still-pending `code-flow-instrumented-validation` change. The sequence is: **schema → engine → interface → Agent Skill distribution → instrumented validation**.

## What Changes

- Create a standalone portable skill at `skills/ikanban-business-flow/` with `SKILL.md`, `references/` and `assets/`. The skill SHALL remain usable independently of the extension and SHALL be distributable as a standalone directory or release artifact.
- Add `SKILL.md` frontmatter with the portable `name`, `description` and `metadata` fields (`version`, `schema-version`) and keep the body concise. Detailed examples, schema rules and architecture guidance SHALL live in reference files loaded only when needed.
- Add reference documents for the YAML format, generation workflow, update workflow, node types, validation rules and architecture patterns. Add canonical `flow.schema.json`, `subflow.schema.json` and realistic Flutter, Fastify, React and error-handling examples in `assets/`.
- Define four operations: **Generate Flow** from source, **Update Flow** after implementation changes or an explicit request, **Validate Flow** for structure/graph/source/outcomes, and **Explain Flow** from existing YAML and source without modifying it unless asked.
- Require evidence for implementation-based nodes and rules, explicit unresolved relationships, an overview of approximately 8 to 20 nodes, subflows only for meaningful complexity, stable IDs, portable source references and an honest limitations report.
- Require updates to locate the existing diagram, inspect current identities and annotations, use Git diff or changed files, classify affected elements, preserve stable IDs and manual annotations, change only affected documents and validate affected relationships. Do not regenerate the whole diagram automatically.
- Cover Flutter (BLoC/Cubit/MVVM/commands/DI/result types/async/Drift/SQLite), Fastify (validation/auth/authorization/transactions/error mapping/status codes/hooks) and React (event handlers/hooks/context/loading/success/failure/integrations), including cross-project frontend/backend boundaries and the distinction between a network boundary and a direct call. Support Dart, TypeScript and JavaScript.
- Add distribution commands: **Install Business Flow Skill**, **Update Business Flow Skill**, **Open Business Flow Skill** and **Export Business Flow Skill**. Support project-level `.agents/skills/ikanban-business-flow/` and OpenCode `.opencode/skills/ikanban-business-flow/`; support global installation only on explicit request.
- Add safe installation: validate the destination, detect existing files and installed version, detect local modifications, present update/preserve/cancel, preserve user changes through explicit review or backup, keep installation idempotent and never modify unrelated skills.
- Copy the canonical skill into the VSIX through the build process rather than maintaining a second hand-edited copy. Verify `SKILL.md`, references, schemas and examples are packaged and relative paths remain valid.
- Keep extension, skill and schema versions distinct and document their compatibility. An unsupported schema version SHALL produce a meaningful diagnostic; the skill SHALL provide migration guidance and SHALL NOT perform unsafe automatic migration.
- Add unit, integration, packaging and isolated-installation tests for generation/update instructions, schema consistency, installation idempotence, modification protection, standalone export and OpenCode discovery.

## Capabilities

### New Capabilities

- `business-flow-agent-skill`: portable Skill directory, metadata, references, canonical schema/examples, generate/update/validate/explain workflows, evidence rules and architecture guidance.
- `business-flow-distribution`: VSIX packaging, install/update/open/export commands, supported destinations, version compatibility, modification protection and idempotence.

### Modified Capabilities

- None. The existing board skill and its installation behavior remain unchanged; the Business Flow skill is a separate portable package.

## Impact

- **Skill source**: new `skills/ikanban-business-flow/` tree with references, schemas and examples.
- **Build and packaging**: copy the canonical skill into the packaged extension; include it in `.vscodeignore`/VSIX checks without duplicating source.
- **VS Code host**: four commands, destination selection, safe installation, update detection, backup/restore and export.
- **Application**: skill package metadata, version compatibility and installation policy; no LLM integration.
- **Webview**: wire the library empty state and install/update actions to the new commands.
- **Tests**: skill content/schema consistency, installation idempotence, modified-file protection, cancellation, standalone export, packaged-VSIX inspection and isolated OpenCode discovery.
- **Security**: destination validation, path containment, no writes outside the selected skill directory, no unrelated skill changes, workspace-trust checks.
- **Compatibility**: additive; existing `Install AI Skill` for the board remains available and unchanged.
