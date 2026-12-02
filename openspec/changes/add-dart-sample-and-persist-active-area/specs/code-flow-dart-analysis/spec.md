# Spec Delta

## MODIFIED Requirements

### Requirement: Entry symbol resolution

The feature SHALL validate that the active document is Dart before starting from the editor. It SHALL first resolve the symbol at the cursor with `vscode.prepareCallHierarchy`. When that call returns no item, the feature SHALL query `vscode.executeDocumentSymbolProvider` and select the innermost Dart function, method or constructor whose range contains the cursor, then retry `vscode.prepareCallHierarchy` at that symbol's selection range. When the cursor is on a call site or inside a method body, the enclosing declaration SHALL be used. When multiple valid call-hierarchy items are returned, the feature SHALL ask the user which symbol to use. When no valid symbol can be found, the feature SHALL distinguish the cause: Dart extension or analysis unavailable, cursor not inside a Dart function or method, or the provider returned no call hierarchy. The message SHALL be actionable and SHALL offer symbol search instead of opening an empty graph. Starting from the editor context menu and from the command palette SHALL use the same resolution rules. The resulting symbol SHALL become the root node of a new session.

#### Scenario: Cursor on a method name

- **WHEN** the user invokes Explore Code Flow with the cursor on a Dart method name
- **THEN** that method becomes the root and only its direct calls are loaded

#### Scenario: Cursor inside a method body

- **WHEN** the cursor is inside the body of a Dart method away from its name
- **THEN** the feature finds the enclosing method through document symbols and resolves it as the root

#### Scenario: Cursor on a call site

- **WHEN** the cursor is on a function or method call inside another Dart method
- **THEN** the enclosing caller method is resolved as the root rather than failing at the call site

#### Scenario: Nested function or callback

- **WHEN** the cursor is inside a nested Dart function or callback
- **THEN** the innermost enclosing function or method is selected when the provider exposes it

#### Scenario: Multiple valid symbols

- **WHEN** the provider returns more than one valid call-hierarchy item
- **THEN** the user can select which symbol becomes the root

#### Scenario: Non-Dart document

- **WHEN** the user invokes the command in a non-Dart document
- **THEN** a clear unsupported-language message is shown and no flow starts

#### Scenario: Dart analysis unavailable

- **WHEN** the Dart extension or analysis is unavailable
- **THEN** the message identifies the unavailable analysis and offers the symbol search instead of blaming the cursor position

#### Scenario: Cursor outside a symbol

- **WHEN** the cursor is in whitespace or outside any Dart function or method
- **THEN** the message explains that the cursor must be inside a function or method and offers symbol search

#### Scenario: No call hierarchy returned

- **WHEN** the provider still returns no call-hierarchy item at the enclosing declaration
- **THEN** the message records that the provider returned no hierarchy and no empty graph is opened

#### Scenario: No symbol found

- **WHEN** no call-hierarchy item can be resolved at the cursor or at the enclosing declaration
- **THEN** the interface explains the limitation and offers to search for a symbol instead of opening an empty graph
