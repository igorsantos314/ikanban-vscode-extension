# Spec Delta

## ADDED Requirements

### Requirement: Remembered active area

The webview SHALL persist the last active iKanban area (`board`, `openSpec` or `codeFlow`) in local storage so hiding or recreating the webview does not force the Board area. When the webview loads, it SHALL choose the area in this order: an explicit area supplied by the host or an explicit area activation message, then the persisted area for the workspace, then `board`. User navigation among Board, OpenSpec and Code Flow SHALL update the persisted area immediately. Explicit commands SHALL continue to activate their stated area and SHALL update the remembered area. A restored or recreated panel without an explicit area SHALL use the remembered area; if that area is Code Flow, it SHALL open in the no-entry search state because the graph session is not persisted.

#### Scenario: Return to Code Flow after a webview recreation

- **WHEN** the user was in Code Flow and the webview is hidden and recreated
- **THEN** the webview opens in the Code Flow area in its no-entry search state instead of forcing Board

#### Scenario: Return to OpenSpec

- **WHEN** the user was in OpenSpec and the webview is recreated
- **THEN** the webview opens in the OpenSpec area and loads the OpenSpec index

#### Scenario: Explicit command wins

- **WHEN** the user runs `iKanban: Open Board` while the remembered area is Code Flow
- **THEN** the webview opens Board and remembers Board for the next restore

#### Scenario: First visit defaults to Board

- **WHEN** no area has been persisted and the host supplies no explicit area
- **THEN** the webview opens Board

#### Scenario: Area navigation persists

- **WHEN** the user switches from Board to Code Flow through the product navigation
- **THEN** the Code Flow area becomes active and is remembered for the next webview recreation
