# Spec Delta

## ADDED Requirements

### Requirement: Language-aware source and availability presentation

The webview SHALL display the selected symbol's language identifier and SHALL use language-appropriate syntax highlighting for Dart, TypeScript, TypeScript React, JavaScript and JavaScript React. Availability, unsupported-language, provider-limitation and unresolved-call messages SHALL name the affected language instead of stating or implying Dart. The Dart-only search and empty-state copy SHALL be replaced with language-aware copy that does not promise capabilities the active provider did not report.

#### Scenario: TypeScript source

- **WHEN** a TypeScript symbol is selected
- **THEN** the details panel shows TypeScript as the language and highlights the source with TypeScript grammar

#### Scenario: JavaScript React source

- **WHEN** a JSX symbol is selected
- **THEN** the details panel shows JavaScript React and uses JavaScript/JSX-appropriate highlighting

#### Scenario: Unsupported language message

- **WHEN** the active document language is unsupported
- **THEN** the message names the language and lists the supported languages

#### Scenario: Provider limitation by language

- **WHEN** implementations cannot be resolved for a TypeScript symbol
- **THEN** the limitation names TypeScript and does not suggest installing the Dart extension
