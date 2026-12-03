# Spec Delta

## ADDED Requirements

### Requirement: Dart adapter through the shared registry

Dart SHALL remain a supported language through the same language-provider contract used by TypeScript and JavaScript. The Dart adapter SHALL declare its availability from the official Dart extension and SHALL report unsupported or unavailable capabilities explicitly. The registry SHALL select the Dart adapter for `dart` documents and SHALL NOT treat Dart as the implicit language for supported documents of another language.

#### Scenario: Dart registry selection

- **WHEN** a Dart document is explored
- **THEN** the Dart adapter handles the call hierarchy, implementations, document symbols, search and source operations

#### Scenario: Dart extension missing

- **WHEN** the Dart extension is not installed
- **THEN** the Dart adapter reports unavailability without blocking TypeScript or JavaScript exploration

#### Scenario: Non-Dart document is not routed to Dart

- **WHEN** a TypeScript document is opened
- **THEN** the Dart adapter is not queried for its symbols or calls
