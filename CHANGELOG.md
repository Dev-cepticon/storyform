# Changelog

All notable changes to the Storyform system for Foundry VTT are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Before 1.0.0, a minor version may include breaking changes; they are always
called out under **Changed** or **Removed**.

How to add an entry:

- Add one line per change under **Unreleased**, in the right section, in the
  same commit as the change. End it with the story ID, e.g. `(S0-07)`.
- Write for a GM or player: say what changed for them, not how the code works.
- Don't quote rules text here. This file is public and the rules are not.
- Delete any section that is still empty when a version is released.

## [Unreleased]

### Added

- MIT `LICENSE` for the code, and a `NOTICE` stating that the Storyform rules
  text and game content are not covered by it and remain all rights reserved.
  (S0-15)
- Contributor best-practices guide in `docs/BEST_PRACTICES.md`.
- <!-- S0-xx: one line per new feature -->

### Changed

- The system manifest now lists the author as "Dev-cepticon" and declares its
  license. (S0-15)
- Repository hygiene: private and build files are ignored, and text files are
  stored with LF line endings on every platform. (S0-01)
- <!-- S0-xx: one line per change in behavior or default value -->

### Fixed

- <!-- S0-xx: one line per bug fix -->

### Removed

- An unused commercial font file, which the system could not redistribute. It
  has also been removed from the repository history. (S0-01)
- <!-- S0-xx: one line per removed feature or file -->

## [0.2.5] - 2026-04-03

Development version, never published as a release. The manifest version was
set to 0.2.5 on this date, and work continued under this number until
2026-09-01.

### Added

- Drag-and-drop Race, Class and Background items onto a character. Their
  ability and skill modifiers, HP bonus and movement are applied.
- Equip and unequip armor. Damage Resistance follows the equipped armor.
- Delete gear from the character sheet.
- Weapon and armor properties have a name and a description.
- A fuller NPC sheet.
- Character sizes and NPC stances, with localized labels.
- Shared "origin" features (modifiers, actions and Hero Dice abilities) on
  Race, Class and Background items.
- Item portraits can be changed from the item header.

### Changed

- The HP modifier moved from Class to Race.
- Characters and NPCs use a shared data structure.
- NPC movement is stored with the other attributes.
- Item sheets share one header layout and style.
- Tab navigation follows Foundry's standard pattern.

### Fixed

- Character sheet health display.
- Edits on item sheets being saved twice.
- Values calculated by the system (derived values) were editable on the sheet
  and could be written back to the database.

## [0.1.0] - 2026-03-31

Development version, never published as a release.

### Added

- First version of the Storyform system for Foundry VTT v13: character and NPC
  actors, and weapon, armor, class, race, background and Derp items, built on
  ApplicationV2 sheets and TypeDataModels.
- Skill checks and attack rolls with Hero Dice.
- Weapon, armor, Race, Class, Background and Derp sheets save their data.
- Optional trace logging for development.
