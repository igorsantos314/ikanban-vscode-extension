# Multi-Root Fixture — Expected Results

This workspace references the Dart, React TypeScript and Fastify fixtures.

```json
{
  "projects": ["flutter-app", "react-app", "fastify-app"],
  "expected": [
    "Workspace folders are listed distinctly.",
    "Symbols from one project are not merged with same-named symbols in another project.",
    "Opening a file from another project preserves the active flow.",
    "A frontend HTTP integration and backend route may be related manually and the relationship must be labeled manual."
  ],
  "limitations": [
    "Automatic frontend-to-backend endpoint resolution is intentionally out of scope.",
    "The manual cross-project relationship is a session-scoped navigation aid, not a runtime call."
  ]
}
```
