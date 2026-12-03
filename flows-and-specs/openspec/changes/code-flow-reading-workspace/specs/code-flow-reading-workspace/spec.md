# Spec Delta

## Purpose

Defines the reading-oriented part of Code Flow Explorer: interactive source navigation, a dependencies view, pinned reading sessions and a distraction-free focus mode that preserves exploration context.

## ADDED Requirements

### Requirement: Interactive source call-site navigation

When the provider reports call-site locations for a selected symbol, the Source Reader SHALL highlight those ranges discreetly and SHALL allow the developer to select a call directly from the displayed source. Selecting a call SHALL expose the destination symbol, allow selecting the destination, allow adding the destination to the current exploration, and allow navigating back to the originating function.

Call-site identity SHALL come from provider ranges and loaded edges. The feature SHALL NOT use regular-expression or textual matching as definitive evidence of a symbol. The feature SHALL NOT request hover, definition or reference information for every token displayed; unresolved calls SHALL be resolved only on explicit user interaction.

#### Scenario: Select a loaded call site

- **WHEN** a call site is highlighted and the user selects it
- **THEN** the destination symbol is shown and can be selected without starting a new flow

#### Scenario: Add a destination

- **WHEN** the user chooses Add to Exploration for a call site whose target is loaded
- **THEN** the target occurrence is added to the current exploration and remains connected to the originating function

#### Scenario: Navigate back

- **WHEN** the user follows a call site and then navigates back
- **THEN** the originating function and its source position are restored

#### Scenario: Unresolved call is not guessed

- **WHEN** a call cannot be resolved from provider evidence
- **THEN** the interface offers an explicit resolve action or reports the limitation and does not invent a destination

#### Scenario: No per-token provider requests

- **WHEN** the source is displayed
- **THEN** the feature does not request hover, definition or reference information for every token

### Requirement: Dependencies panel

The details area SHALL provide a Dependencies panel showing directly called methods, owning classes, interfaces, implementation candidates, reliably identified fields and types, and call-site locations when the provider supplied them. It SHALL distinguish call-hierarchy information from complete dependency analysis and SHALL state when the provider does not guarantee that every dependency was identified.

#### Scenario: Direct dependencies

- **WHEN** the selected symbol has loaded direct calls
- **THEN** the Dependencies panel lists the targets, owners and call sites

#### Scenario: Candidate implementations

- **WHEN** implementation candidates have been requested
- **THEN** they appear as candidates and are not presented as runtime dependencies

#### Scenario: Incomplete provider guarantee

- **WHEN** the provider does not guarantee complete dependency information
- **THEN** the panel states that the list is call-hierarchy based and may be incomplete

#### Scenario: No loaded dependencies

- **WHEN** no direct calls have been loaded
- **THEN** the panel offers Load Direct Calls or explains that the provider returned no result

### Requirement: Pinned Reading Mode

The feature SHALL allow the developer to pin selected functions and read them together in a vertical, user-controlled sequence. A session SHALL allow at most ten pinned functions. Pinning SHALL not load calls, and source SHALL be retrieved on demand through the existing source request and cache.

Each reading entry SHALL preserve the qualified name, owning class, original source file, original line numbers, complete source, language, relationship to the current exploration and navigation actions. Functions SHALL NOT be concatenated into a fictitious executable source file. The developer SHALL be able to remove and reorder pinned functions. When a pin's source is unavailable, the entry SHALL state the limitation and offer Open in Editor.

#### Scenario: Pin a function

- **WHEN** the user pins a selected function
- **THEN** it is added to the reading list with its identity, file and complete source

#### Scenario: Pin limit

- **WHEN** ten functions are pinned and the user attempts another pin
- **THEN** the action is refused with an explicit limit message and the existing pins remain

#### Scenario: Reorder and remove

- **WHEN** the user moves a pinned function up or down or removes it
- **THEN** the reading order updates and the other pinned entries remain intact

#### Scenario: Read together

- **WHEN** several related functions are pinned
- **THEN** their complete sources can be read vertically without switching editor tabs

#### Scenario: Pin source is stale

- **WHEN** the code for a pinned function changed
- **THEN** the entry shows a stale indicator and can be refreshed or opened in the editor

#### Scenario: No fictitious concatenation

- **WHEN** multiple functions are displayed in Reading Mode
- **THEN** each remains a separate labeled unit and no synthetic executable file is created

### Requirement: Focus Mode

The feature SHALL provide a Focus Mode that hides the project explorer, reduces secondary controls, preserves breadcrumbs and maximizes the Source Reader or Reading Mode. Essential navigation actions SHALL remain available. Entering and leaving Focus Mode SHALL restore the previous layout, panel widths, collapsed panels and exploration state.

#### Scenario: Enter Focus Mode

- **WHEN** the user activates Focus Mode
- **THEN** the project explorer and secondary controls are hidden and the reading area is maximized

#### Scenario: Keep context

- **WHEN** Focus Mode is active
- **THEN** breadcrumbs and essential back, forward, refresh and exit actions remain available

#### Scenario: Exit Focus Mode

- **WHEN** the user leaves Focus Mode
- **THEN** the previous panel widths, collapsed panels and selected occurrence are restored

#### Scenario: Focus with Reading Mode

- **WHEN** Focus Mode is active while Reading Mode is selected
- **THEN** the pinned reading list occupies the maximized reading area
