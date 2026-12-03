# Spec Delta

## ADDED Requirements

### Requirement: Incoming call and reference exploration

The engine SHALL expose incoming-call and reference lookup as explicit, bounded operations separate from outgoing graph expansion. Incoming calls SHALL be normalized into caller nodes and call-site locations, deduplicated and capped at the configured result limit. They SHALL NOT be inserted into the outgoing tree as ordinary children and SHALL NOT be presented as confirmed execution. References SHALL be returned as navigation locations and SHALL NOT create call edges.

The engine SHALL discard stale incoming-call or reference responses when the session or analysis generation changes. A failed lookup SHALL leave the existing graph unchanged and report the failure locally.

#### Scenario: Find callers

- **WHEN** the user requests incoming calls for a node
- **THEN** up to the configured limit of unique callers is returned with their call sites and the outgoing tree remains unchanged

#### Scenario: Caller selection

- **WHEN** the user selects an incoming caller
- **THEN** the caller can become a new flow root or be inspected without inventing an outgoing edge

#### Scenario: References are not calls

- **WHEN** the reference provider returns locations that are not reported as incoming calls
- **THEN** the interface lists references and creates no call edge

#### Scenario: Stale caller response

- **WHEN** an incoming-call response arrives after the session or generation changed
- **THEN** the response is discarded and the current graph is not modified

#### Scenario: Incoming result limit

- **WHEN** the provider returns more callers than the supported limit
- **THEN** the first bounded set is shown and the result is marked partial
