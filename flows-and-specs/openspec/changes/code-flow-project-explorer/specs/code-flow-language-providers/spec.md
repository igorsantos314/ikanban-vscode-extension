# Spec Delta

## ADDED Requirements

### Requirement: Incoming calls and references provider operations

The language-provider contract SHALL support incoming calls and references as optional capabilities. Adapters SHALL report whether each operation is supported, unavailable, empty, partial, ambiguous or failed. An adapter SHALL use the native provider object obtained for the symbol and SHALL NOT synthesize a provider object when one is required. When a capability is not supported, the adapter SHALL report the limitation rather than returning an empty result as proof.

#### Scenario: Incoming calls supported

- **WHEN** the provider supports incoming calls for a Dart or TypeScript symbol
- **THEN** the adapter returns normalized callers and call sites

#### Scenario: Incoming calls unsupported

- **WHEN** the provider does not support incoming calls
- **THEN** the adapter reports unsupported and the interface does not claim that no callers exist

#### Scenario: References supported

- **WHEN** the provider supports references
- **THEN** the adapter returns normalized locations without converting them into calls

#### Scenario: Native handle required

- **WHEN** an incoming-call request requires a provider handle
- **THEN** the adapter prepares the native object first and reports an explicit limitation when preparation fails
