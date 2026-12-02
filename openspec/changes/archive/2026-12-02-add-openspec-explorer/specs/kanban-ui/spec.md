# Spec Delta

## ADDED Requirements

### Requirement: Product-area navigation

The iKanban webview SHALL expose a compact product-area navigation with the entries `Board` and `OpenSpec`. The navigation SHALL remain available without hiding the existing board toolbar or its actions, SHALL use an icon and readable label for each entry, SHALL indicate the active area without relying on color alone, and SHALL be keyboard operable. Switching areas SHALL NOT discard an area's valid board data, selected task dialog, open column page or scroll position when the area is returned to. The `OpenSpec` entry SHALL open the dedicated OpenSpec Explorer, and the feature SHALL NOT convert board tasks into OpenSpec documents or the reverse.

#### Scenario: Navigation entries

- **WHEN** the iKanban webview renders the board
- **THEN** the `Board` and `OpenSpec` entries are visible, the Board entry shows the active state and both have accessible labels

#### Scenario: Switch areas and return

- **WHEN** the user opens the OpenSpec area and then returns to the Board area
- **THEN** the board shows its previous loaded state and applicable reading position

#### Scenario: Keyboard switch

- **WHEN** the product-area navigation has focus and the user activates the OpenSpec entry with the keyboard
- **THEN** the OpenSpec Explorer opens and focus moves to its tree or search field

#### Scenario: Board actions remain

- **WHEN** the product-area navigation is visible on the board
- **THEN** the existing create-task, column, refresh and validation actions remain available
