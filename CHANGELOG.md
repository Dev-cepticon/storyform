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

### Upgrade notes

- **Back up your world first.** The first time a GM opens a world with this
  version, Storyform asks whether to update the world's data. Choose
  **Update now** to update it once and see a summary of what changed (don't
  close or reload the world until the summary appears), or **Not now** to
  leave the world unchanged and be asked again next time.
  Locked compendiums are skipped but keep working; unlock them and run
  `game.storyform.migrateWorld()` as GM to update them. (S1-06)

### Added

- A "Debug logging" option in Game Settings (per user, off by default) for
  troubleshooting. It replaces the always-off developer switch. (S1-04)
- For developers: the rules math for checks, Difficulty, damage, skill points
  and Hero Dice now lives in one unit-tested module (`module/rules/`). Nothing
  changes at the table yet; sheets and rolls switch to it in later stories.
  (S1-05)
- Sheets, dialogs and chat cards follow Foundry's light or dark theme. Dark
  stays the default look. (S1-11)
- The Inter font now ships with the system (SIL Open Font License), so text
  looks the same on every computer. (S1-11)
- A visible focus outline when you move through a sheet with the keyboard.
  (S1-11)
- Active Effects can change a character's or NPC's DCs, Speed, actions,
  Reactions and Hero Dice through `system.mod.*` change keys (see
  `docs/ACTIVE_EFFECTS.md`). Character Speed already follows them; rolls will
  use the DC changes in a later release. NPC Speed doesn't follow them yet. (S1-07)
- For developers: a registry of every weapon and armor property (31 and 28)
  and every status effect (18), with stable keys and English names, available
  as `CONFIG.STORYFORM.properties` and `CONFIG.STORYFORM.statuses`. Nothing
  changes at the table yet. (S1-10)
- For developers and content authors: `docs/SCHEMA.md`, the data contract for
  every actor and item field, the registry keys and the planned data upgrades.
  (S1-10)

### Changed

- Skill DCs lowered by class and background modifiers now stop at 5, the
  lowest a skill can go. (S1-07)
- Skill points are now counted from each ability DC **after** race
  modifiers, as the rules say. A race that lowers an ability DC gives more
  points; one that raises it gives fewer. Some existing characters may now show
  an overspent warning, which names the race. Nothing in their data changes.
  (S1-08)
- Labels for abilities, skills, sizes and NPC stances now follow the user's
  language at display time. Modules can add to these lists while Foundry
  starts up. (S1-04)
- Easier-to-read text: body text is slightly larger (14px, labels 12px), and
  grey hint text, success/failure colours and control outlines meet
  accessibility contrast levels. (S1-11)
- Once-per-round abilities on races, classes and backgrounds are now stored
  under a new name that matches the rules ("once per round", not "once per
  turn"). Existing abilities are moved automatically; nothing is lost. (S1-06)

### Fixed

- Weapon sheet: the Category and Tier dropdowns have visible labels (no more
  "— Tier"); the armor Tier label is translatable. (S1-12)
- Labels on the weapon, armor, class, background and derp sheets are no
  longer cut off at the left edge. (S1-12)
- Roll and damage chat cards are readable in both themes; the outcome is
  shown in words and colour. (S1-12)
- The "Change image" tooltip on race sheets is translatable. (S1-12)

## [0.2.6] - 2026-12-21

Bug-fix release for Foundry VTT v13 (tested on build 351). No data fields were
renamed or removed, so existing worlds keep their data.

### Upgrade notes

- **Back up your world first.**
- If you are upgrading a world that already has NPCs, run the upgrade macro
  once as GM: copy
  [`tools/macros/fix-npc-herodice-0.2.6.js`](https://github.com/Dev-cepticon/storyform/blob/v0.2.6/tools/macros/fix-npc-herodice-0.2.6.js)
  into a new Script macro and run it. It gives existing NPCs 0 Hero Dice,
  keeps any pool you gave an NPC on purpose, and is safe to run again.
- Once-per-round actions that earlier versions already erased cannot be
  recovered. Re-enter them.

### Added

- MIT `LICENSE` for the code, and a `NOTICE` stating that the Storyform rules
  text and game content are not covered by it and remain all rights reserved.
  (S0-15)
- Contributor best-practices guide in `docs/BEST_PRACTICES.md`.
- Upgrade macro `tools/macros/fix-npc-herodice-0.2.6.js`. If you are
  upgrading a world, run it once as GM to give existing NPCs 0 Hero Dice. It is
  safe to run again. NPCs whose maximum you raised keep their pool. (S0-08)

### Changed

- The system manifest now lists the author as "Dev-cepticon" and declares its
  license. (S0-15)
- Repository hygiene: private and build files are ignored, and text files are
  stored with LF line endings on every platform. (S0-01)
- New NPCs start with 0 Hero Dice. Characters still start with 5. (S0-08)
- A weapon with no damage set now uses a corrected default for its tier:
  melee and missile weapons 1d4 to 1d12, guns 1d8 to 2d8. The "Default for
  Tier N" hint on the weapon sheet shows the new values. (S0-12)
- A character's Speed and Damage Resistance are now calculated and shown
  read-only. Speed comes from the race, and Damage Resistance currently counts
  equipped armor only. Innate race Damage Resistance arrives in a later
  release. If you typed DR by hand, it will be recalculated. (S0-11)
- Once-per-round actions on Class and Background items are now edited as a
  list, with Add and Delete buttons. (S0-06)
- Debug messages are no longer written to the browser console. (S0-04)

### Fixed

- Storyform no longer replaces Foundry's built-in template helpers, such as
  `concat`. Replacing them broke text in other modules. (S0-04)
- NPC skill and ability rolls showed "DC NaN" and always failed. (S0-07)
- Once-per-round actions on Class and Background items were erased whenever
  the item was saved. Entries that were already lost cannot be recovered;
  re-enter them. (S0-06)
- Attacks with an empty or invalid weapon damage formula no longer fail. An
  invalid formula now shows a warning. (S0-12)
- Biographies now display on character and NPC sheets after saving. (S0-11)
- Broken markup in four sheet templates is repaired. (S0-11)
- Pressing Cancel in the roll dialog no longer makes the roll anyway. This
  applies to skill, ability and attack rolls. (S0-20)
- The weapon, armor, Class, Background and Derp sheets were unusable on
  Foundry 13.351: every field was locked, the item image filled the window,
  and the sheet could not scroll. They are now editable, the image is sized
  to the header, and long sheets scroll. (S0-19)
- Edits on the weapon and armor sheets were saved twice and could be lost.
  (S0-05)
- Clicking a portrait now opens the image picker on every character, NPC and
  item sheet. (S0-10)
- Dropping a second Race, Class or Background on a character replaced the old
  one without asking, and could lose it if the new one failed to add.
  Storyform now asks first, and removes the old one only after the new one is
  on the character. Dragging an origin within its own sheet no longer deletes
  it. (S0-09)
- Saving a Race, Class or Background no longer resets a skill modifier's type
  or a once-per-round action's cost. A Background skill modifier set to Base
  is no longer saved as Primary. (S0-06)

### Removed

- An unused commercial font file, which the system could not redistribute. It
  has also been removed from the repository history. (S0-01)
- A settings button in the header of the NPC, Class, Background and Derp
  sheets that did nothing. Foundry's own "Configure Sheet" control remains.
  (S0-10)

### Known issues

- Some labels on the weapon sheet header are missing or unclear (Category has
  no label), and labels at the left edge of item sheets can be clipped.
- NPC Hero Dice can't be edited on the NPC sheet yet, and NPC skills show
  internal names (for example `firstAid`).
- A new character shows "No Race" but leaves Class and Background blank.
- Chat card text has low contrast.
- The "Change Image" tooltip is not translated.
- Dropping the same Race again asks to replace it with itself.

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

[Unreleased]: https://github.com/Dev-cepticon/storyform/compare/v0.2.6...HEAD
[0.2.6]: https://github.com/Dev-cepticon/storyform/releases/tag/v0.2.6
