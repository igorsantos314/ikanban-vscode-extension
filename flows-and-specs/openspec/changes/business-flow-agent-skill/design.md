# Design

## Context

See `proposal.md` for motivation and the two capability specs for behavior. The existing board skill lives in `resources/skills/ikanban` and is installed by `installAgentSkill` into `.agents/skills/ikanban`. That mechanism writes a fixed template and a managed `AGENTS.md` block. Business Flow needs a larger package, multiple destinations and safe modification-aware updates, so it needs a separate distribution path while preserving the board skill unchanged.

## Goals / Non-Goals

**Goals:**

- Keep one canonical skill source outside the extension runtime and package it without duplication.
- Make generation, update, validation and explanation predictable for external agents.
- Install and update safely, idempotently and only in the selected destination.
- Keep schema, skill and extension versions compatible and diagnosable.

**Non-Goals:**

- An LLM API, model-specific prompts or an agent runtime inside the extension.
- Automatic regeneration of diagrams after source changes.
- Global installation by default or writing into every discovered agent directory.
- Replacing the board `ikanban` skill or its `AGENTS.md` pointer.

## Decisions

### 1. Canonical skill source at `skills/ikanban-business-flow/`

The repository keeps the authored package at `skills/ikanban-business-flow/` with `SKILL.md`, `references/`, `assets/` and a generated `manifest.json`. The build copies it to `resources/skills/ikanban-business-flow/` for packaging. The packaged copy is never hand-edited. Tests compare the packaged tree with the canonical source and fail on drift.

Alternatives considered: editing directly under `resources/` (couples skill authoring to packaging), a separate repository (harder to keep schema-compatible), and generating the skill from code (unnecessary).

### 2. `SKILL.md` is a dispatcher; details live in references

The body contains the operating rules, the evidence contract, the write-scope rule and a short routing table: generate → `generation-guide.md`, update → `update-guide.md`, validate → `validation-rules.md`, explain → `SKILL.md` plus source. Node and edge semantics live in `node-types.md`; architecture guidance in `architecture-patterns.md`; the format in `yaml-format.md`. This keeps the default context small and supports progressive disclosure.

Alternatives considered: one long `SKILL.md` (high context cost and harder maintenance) and model-specific prompt files (violates portability).

### 3. The schema assets are build outputs copied from the extension contract

The schema change generates `flow.schema.json` and `subflow.schema.json`. The skill build copies those exact files into `assets/`. A test compares hashes and validates every example against them. The skill's validation reference points to the schema version and the same semantic rules rather than restating a divergent schema.

Alternatives considered: a second schema authored for the skill (drift) and linking to a URL (offline violation).

### 4. A small manifest supports safe update detection

Each package contains `manifest.json` with `name`, `version`, `schemaVersion` and a SHA-256 hash per shipped file. Installation writes the manifest with the package. Update detection reads the installed manifest and hashes: missing manifest indicates an older or manually copied install; matching hashes indicate an unmodified version; differing hashes indicate local modifications. If the manifest is missing, the extension falls back to the `SKILL.md` frontmatter version and treats unknown files as potentially modified.

Alternatives considered: comparing only `SKILL.md` (misses edits in references), storing state in extension global storage (lost when the extension is reinstalled or the project is moved), and no modification detection (unsafe overwrite).

### 5. Installation is a destination-scoped copy with atomic writes and backup

`BusinessFlowSkillInstaller` resolves a destination root, validates containment and trust, reads the existing manifest, compares versions and hashes, and asks the host/UI for `update`, `preserve` or `cancel`. On update it writes a backup under a clearly named sibling directory (for example `.backup/ikanban-business-flow-<timestamp>/`) and then writes files atomically. It writes only inside `<destinationRoot>/ikanban-business-flow/`. Re-running with identical content performs no writes and reports `current`.

Alternatives considered: overwriting in place (destructive), writing a merged tree (ambiguous ownership), and invoking the board installer (different contract and AGENTS.md semantics).

### 6. Supported destinations are explicit

Project scope supports `.agents/skills/ikanban-business-flow/` and `.opencode/skills/ikanban-business-flow/`. Global scope is offered only through an explicit command choice and uses `os.homedir()` with platform-independent path joins for the documented OpenCode and portable locations. The extension never enumerates and writes every agent directory. The flow library's install action uses the same destination picker.

Alternatives considered: auto-detecting all agent directories (surprising writes), a fixed Linux path (not portable), and writing into the extension install directory (not discoverable).

### 7. Export produces a complete portable directory

**Export Business Flow Skill** copies the bundled package to a user-selected folder as `ikanban-business-flow/`, preserving references, schemas, examples and manifest. It does not require the extension afterward. A later enhancement may add zip export; the portable directory is the required artifact.

Alternatives considered: exporting only `SKILL.md` (incomplete), and exporting the installed modified copy (ambiguous source).

### 8. Versions are distinct and checked

The extension version comes from `package.json`; the skill version from `manifest.json`/frontmatter; the schema version from the document and schema assets. The skill package declares the schema range it supports. The installer reports all three. An unsupported schema version produces a diagnostic and migration guidance from the skill; no automatic migration runs.

Alternatives considered: one shared version (forces irrelevant releases) and no compatibility check (silent breakage).

### 9. Commands are host-level and testable without a real agent

The four commands call application services with injected filesystem, destination picker and output adapters. OpenCode discovery is tested by installing into an isolated temporary configuration and asserting the expected path and metadata. Real model behavior is not claimed by these tests; it belongs to manual acceptance in the final validation change.

Alternatives considered: testing only the presence of files (does not prove discovery) and claiming agent compliance without a real session (explicitly forbidden).

### 10. Packaging is verified as part of the normal build

A packaging test inspects the produced VSIX list and asserts every required skill asset is present, relative paths resolve and `.vscodeignore` does not exclude them. The board skill and its assets remain included as before.

Alternatives considered: manual package inspection (not repeatable) and relying on `vsce ls` output alone (does not assert contents).

## Risks / Trade-offs

- **Manifest and file hashes can drift** → generate the manifest during the build, test hash stability and fail packaging on mismatch.
- **Backup directories can accumulate** → use one clearly named backup per update and document cleanup; do not treat backups as installed skills.
- **Global paths differ by platform** → use `os.homedir()` and path joins, document the supported locations and test with injected home directories.
- **Local modifications may be intentional** → never auto-overwrite; require an explicit choice and preserve a backup.
- **Skill examples can become stale** → validate every example against the canonical schema in CI and fail on mismatch.
- **Packaging exclusions can silently drop assets** → VSIX inspection test covers every required file.
- **Installer can write outside the selected root** → centralize destination containment and test traversal/symlink cases.

## Migration Plan

No existing board skill data changes. Add the new package and commands additively. An older manually copied Business Flow skill without a manifest is detected as modified and requires an explicit update or preserve choice. Removing the feature leaves installed skill files in place; the extension does not delete user files automatically.

## Open Questions

None. The canonical source location, manifest format, destinations and update policy are fixed for validation.
