# Storyform data schema: contract v1

**Status:** Draft for sign-off (S1-10, Sprint 1) · **Owner:** Systems Design · **Applies to:** Foundry VTT v13
**Sign-off:** Systems Design, Core, Content, plus the rules review. Then Rules Owner approval.

This document is the **contract** for every piece of data the Storyform system stores: actor and item fields, their types, defaults and meaning, the registry keys that items refer to, and the migrations that move a 0.2.6 world to contract v1. Code (`module/data/*`), content source files (`content/`), the content validator and the sheets all follow it.

What this document is **not**: a rules reference. It names fields and keys and says what they mean in plain words. It does not reproduce the rulebook. Effect text for properties and statuses lives in the private content source. Game mechanics (keys, labels and numbers) are public data in `module/registry/` (D-23). Rulings are cited only by ID (`R-xx`).

**How to change it:** any change to a field name, type, allowed values or meaning is a contract change. It needs a new contract minor version (v1.1, …), a CHANGELOG line, and, if stored data changes, a migration (see §11) in the same commit. Adding an optional field with a default is a minor change. Renaming, removing or retyping a field is a migration.

---

## Contents

1. [Conventions](#1-conventions)
2. [Shared parts](#2-shared-parts)
3. [Actor: character](#3-actor-character)
4. [Actor: npc](#4-actor-npc)
5. [Items: origins (race, class, background)](#5-items-origins)
6. [Items: derp, weapon, armor, gear](#6-items-derp-weapon-armor-gear)
7. [Property registry](#7-property-registry)
8. [Status registry and modifier targets](#8-status-registry-and-modifier-targets)
9. [Runtime state (not stored on documents)](#9-runtime-state-not-stored-on-documents)
10. [Validation](#10-validation)
11. [Migration map: 0.2.6 → contract v1](#11-migration-map-026--contract-v1)
12. [Contract decisions log](#12-contract-decisions-log)

**Column key in field tables.** _Status_: **kept** = exists in 0.2.6 unchanged. **new** = added in v1 (no migration needed: the default applies). **changed** = renamed, retyped or restructured (migration listed in §11). **derived** = computed in `prepareDerivedData`, never stored and never given a form `name`.

---

## 1. Conventions

| Topic        | Rule                                                                                                                                                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keys         | Field names and enum values are **camelCase ASCII** and **stable**. A key is never reused for a different meaning. Display text is never a key.                                                                             |
| Labels       | Every field and enum value has an i18n label `STORYFORM.<Area>.<Name>` in `lang/en.json`. Registry records carry their own `label` key.                                                                                     |
| Numbers      | Integers unless stated. DCs are integers 1–30.                                                                                                                                                                              |
| DC changes   | **Every modifier is a signed change to a DC: negative = easier, positive = harder** (R-03). Only Hero Dice add to a roll total. No field stores a "bonus to the roll".                                                      |
| Empty values | Strings default to `""`, lists to `[]`, optional references to `null`. A missing optional field means its default.                                                                                                          |
| Text         | Short mechanical text (`effect`, `condition`, `trigger`) is plain text, escaped on display. Long text (`description`, `biography`) is HTML, shown only through Foundry's enrichment.                                        |
| Entry ids    | Every entry in a list that runtime state refers to (once-per-round and Hero Dice abilities) has an `id`: 16 random alphanumeric characters (`foundry.utils.randomID()`), created when the entry is added and never changed. |
| Constants    | Rule numbers (floors, caps, defaults) come from `RULES` in `module/constants.mjs`. Enum key lists come from `module/constants.mjs` or `module/registry/`. Nothing duplicates them.                                          |
| Content IDs  | Compendium documents get deterministic 16-character `_id`s from `sha1("<pack>:<slug>")`, and carry `flags.storyform.source = { book, version, section }`.                                                                   |

### Shared enums

| Enum              | Values                                                                                | Source                                                            |
| ----------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| ability           | `str`, `dex`, `int`, `cha`                                                            | `ABILITY_KEYS`                                                    |
| skill             | the 16 keys in `SKILLS_BY_ABILITY` (e.g. `firstAid`, `techArcana`)                    | `SKILL_KEYS`                                                      |
| size              | `tiny`, `small`, `medium`, `large`, `huge`. Sets token footprint only (R-34)          | `SIZE_KEYS`                                                       |
| disposition       | `friendly`, `neutral`, `hostile`                                                      | `STANCE_KEYS` (renamed `DISPOSITION_KEYS` with the NPC migration) |
| weaponCategory    | `melee`, `missile`, `gun` (R-11). `missile` is new in v1                              | `WEAPON_CATEGORY_KEYS`                                            |
| attackType        | `melee`, `brawling`, `shooting`. The physical damage types for DR (R-10)              | new constant (E20)                                                |
| hazardTag         | `poison`, `energy` (fire/energy), `arcane` (R-10)                                     | new constant (E20)                                                |
| drAppliesTo       | `all`, any `attackType`, any `hazardTag`, or `choice` (chosen on the actor, see §2.4) | —                                                                 |
| rangeBand         | `adjacent`, `short`, `medium`, `long`, `extreme` (R-11)                               | new constant (E20)                                                |
| skillModifierType | `base` (the primary skill), `related`                                                 | `SKILL_MOD_TYPES` (rename not approved)                           |

---

## 2. Shared parts

These sub-schemas are reused by several document types. They are built by the helpers in `module/data/shared-schema.mjs`.

### 2.1 Ability modifier, `abilityModifiers[]` entry

| Field      | Type                       | Default | Meaning                                                                                                                                                                                                     | Status                   |
| ---------- | -------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `ability`  | ability enum or `"choice"` | `"str"` | The ability whose DC changes. `"choice"` means the player picks it on their character (e.g. "−1 to any ability").                                                                                           | changed (`choice` added) |
| `chosen`   | ability enum or `""`       | `""`    | Only for `ability: "choice"`, and only on the actor's own copy of the item: the ability the player picked. Empty = not chosen yet (the sheet prompts for it; the modifier doesn't apply until it's chosen). | new                      |
| `modifier` | integer, signed            | `-1`    | DC change (R-03).                                                                                                                                                                                           | kept                     |

### 2.2 Skill modifier, `skillModifiers[]` entry

| Field      | Type              | Default      | Meaning                                                                                                                       | Status              |
| ---------- | ----------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `skill`    | skill enum        | `"brawling"` | The skill whose DC changes. v1 adds `choices` validation.                                                                     | changed (validated) |
| `modifier` | integer, signed   | `-1`         | DC change. Origin skill modifiers stack and may take a skill below the buy floor, down to the absolute floor (R-06).          | kept                |
| `type`     | skillModifierType | `"base"`     | `base` = the origin's primary skill, `related` = a secondary skill. Used by the validator's "one primary, two related" check. | kept                |

### 2.3 Perk, `perks[]` entry

"Perk" is the umbrella term for any feature granted by a race, class, background or item (R-30). A perk with no structured mechanics is just a named description.

| Field         | Type   | Default | Meaning                       | Status |
| ------------- | ------ | ------- | ----------------------------- | ------ |
| `name`        | string | `""`    | Display name.                 | new    |
| `description` | string | `""`    | Short mechanical description. | new    |

### 2.4 DR bonus, `drBonus[]` entry

Innate or conditional damage resistance. Race traits and items use it (R-10).

| Field       | Type                          | Default | Meaning                                                                                                                                              | Status |
| ----------- | ----------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `appliesTo` | drAppliesTo                   | `"all"` | Which damage it reduces: all damage, one attack type, or one hazard tag. `choice` = picked on the actor (e.g. "one damage type chosen at creation"). | new    |
| `chosen`    | attackType, hazardTag or `""` | `""`    | Only for `appliesTo: "choice"`, on the actor's copy.                                                                                                 | new    |
| `value`     | integer ≥ 0                   | `2`     | DR points.                                                                                                                                           | new    |

### 2.5 Once-per-round ability, `oncePerRound[]` entry

Replaces 0.2.6's `oncePerturn` (renamed per R-09). How triggered use works is defined by R-09 and implemented in the roll and combat code.

| Field         | Type        | Default | Meaning                                                                                  | Status                          |
| ------------- | ----------- | ------- | ---------------------------------------------------------------------------------------- | ------------------------------- |
| `id`          | string(16)  | random  | Stable entry id (§1).                                                                    | new                             |
| `name`        | string      | `""`    | Display name.                                                                            | kept                            |
| `actionCost`  | integer 0–3 | `1`     | Actions it costs on your own turn.                                                       | changed (was `cost`, default 0) |
| `trigger`     | string      | `""`    | When it can be used outside your turn, in a few words. Empty = only on your turn (R-09). | new                             |
| `description` | string      | `""`    | Short mechanical description.                                                            | kept                            |

### 2.6 Hero Dice ability, `heroDiceAbilities[]` entry

| Field         | Type        | Default | Meaning                                   | Status |
| ------------- | ----------- | ------- | ----------------------------------------- | ------ |
| `id`          | string(16)  | random  | Stable entry id (§1).                     | new    |
| `name`        | string      | `""`    | Display name (R-35: "Hero Dice Ability"). | kept   |
| `cost`        | integer ≥ 1 | `1`     | Hero Dice spent to use it.                | kept   |
| `actionCost`  | integer 0–3 | `1`     | Actions it costs.                         | new    |
| `trigger`     | string      | `""`    | As in §2.5.                               | new    |
| `description` | string      | `""`    | Short mechanical description.             | kept   |

**Use (R-42)** is behavior, not data. Clicking **Use** opens a confirmation that shows the Hero Dice cost. On confirm, the cost is spent from the actor's pool (`spendHeroDice`), the ability is marked used this round in runtime state (§9), and a chat card is posted. If the pool can't pay, the button is disabled with a tooltip. Nothing about the use is stored on the item.

### 2.7 Uses, `uses`

For gear with limited uses. Nothing restores uses automatically (R-27). Most gear doesn't track uses, so the default is untracked; an item with limited uses sets `max` (3 unless its entry says otherwise, R-27).

| Field   | Type        | Default | Meaning                                            | Status |
| ------- | ----------- | ------- | -------------------------------------------------- | ------ |
| `value` | integer ≥ 0 | `0`     | Uses left.                                         | new    |
| `max`   | integer ≥ 0 | `0`     | Uses when full. `0` = the item doesn't track uses. | new    |

### 2.8 Item property reference, `properties[]` entry (weapons and armor)

| Field   | Type                       | Default    | Meaning                                                                                                                      | Status                         |
| ------- | -------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `key`   | registry key or `"custom"` | `"custom"` | A key from the property registry for this item type (§7), or `custom` for a GM-made property.                                | changed (was free-text `name`) |
| `name`  | string                     | `""`       | Display name. Empty = use the registry label. Set it to reskin a registry property for the setting, or to name a custom one. | kept (meaning narrowed)        |
| `value` | integer or `null`          | `null`     | A per-item number, when a property needs one (e.g. a GM-set threshold). Most properties leave it `null`.                     | new                            |
| `notes` | string                     | `""`       | Short mechanical notes. For `custom` properties, the whole effect.                                                           | changed (was `description`)    |

---

## 3. Actor: character

`Actor` type `character`. Data model `module/data/actor-character.mjs`.

| Field                                                                             | Type         | Default | Meaning                                                                                                                                                             | Status                                                               |
| --------------------------------------------------------------------------------- | ------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `abilities.<ability>.dc`                                                          | integer 8–30 | `20`    | The rolled or entered ability DC, before race modifiers. Rolled DCs have a floor of 8 (R-05).                                                                       | kept                                                                 |
| `abilities.<ability>.total`                                                       | integer      | —       | DC after race modifiers. May go below 8 (R-05).                                                                                                                     | derived                                                              |
| `abilities.<ability>.isBelowSoftFloor`                                            | boolean      | —       | `total` is below the soft floor of 6; the sheet warns (R-05).                                                                                                       | derived (new)                                                        |
| `abilities.<ability>.skillPoints` / `.skillPointsSpent` / `.skillPointsRemaining` | integer      | —       | Skill-point budget for the ability's skills, from the DC **after** race (R-04).                                                                                     | derived                                                              |
| `skills.<skill>.dc`                                                               | integer 8–30 | `20`    | The DC bought with skill points. Points can't buy below 8 (R-06).                                                                                                   | kept                                                                 |
| `skills.<skill>.total`                                                            | integer      | —       | DC after origin skill modifiers, floored at 5 (R-06). Situational modifiers (statuses, Derps, Difficulty) are applied per roll, not here.                           | derived                                                              |
| `attributes.hp.value`                                                             | integer ≥ 0  | `15`    | Current HP. At 1–3 the character is unconscious, at 0 dead (R-16).                                                                                                  | kept                                                                 |
| `attributes.hp.bonus`                                                             | integer      | `0`     | Extra max HP from optional progression or a GM decision.                                                                                                            | new                                                                  |
| `attributes.hp.max`                                                               | integer      | —       | HP baseline world setting (15 by default) + race `hpBonus` (R-14) + `hp.bonus`.                                                                                     | changed → derived                                                    |
| `attributes.heroDice.value`                                                       | integer 0–10 | `5`     | Hero Dice in the pool. New characters start with 5 (R-08).                                                                                                          | changed (was `herodice`)                                             |
| `attributes.heroDice.max`                                                         | integer 0–10 | `5`     | The character's cap. The world setting supplies the default (R-08: 5; optional 3 or 7). The schema allows up to `RULES.heroDiceCapLimit`.                           | changed (was `herodice`, max 5)                                      |
| `attributes.actions`                                                              | integer ≥ 0  | `3`     | Actions per turn (R-13).                                                                                                                                            | kept                                                                 |
| `attributes.speed`                                                                | integer      | —       | Squares per Move: the race's `speed`, or the default Speed of 3 with no race (`RULES.speedDefault`, added in E20), after status effects.                            | derived (was the derived `movement`)                                 |
| `attributes.drBonus`                                                              | integer      | `0`     | A flat DR adjustment the GM sets by hand (rare).                                                                                                                    | new                                                                  |
| `attributes.dr`                                                                   | object       | —       | `{ all, melee, brawling, shooting, vs: { poison, energy, arcane } }`: equipped armor DR (one armor at a time) + race and item `drBonus` entries + `drBonus` (R-10). | changed → derived (was a stored integer that was always overwritten) |
| `details.traits`                                                                  | string[]     | `[]`    | Personality traits: short entries, picked from or inspired by the trait table (R-43). Each up to 60 characters.                                                     | new (replaces `details.personality`)                                 |
| `details.biography`                                                               | HTML         | `""`    | Free-form biography.                                                                                                                                                | kept                                                                 |
| `details.race` / `.class` / `.background`                                         | string       | —       | Names of the owned origin items.                                                                                                                                    | derived                                                              |

**Origins:** a character owns at most one race, one class and one background (`ORIGIN_TYPES`). Dropping a second one replaces the first after confirmation (S0-09).

**Not stored on a character (R-42, R-43):** no "earned", "requested" or "played it" Hero Dice data. Only the GM changes the pool, through the sheet's ± control or the GM award tools.

---

## 4. Actor: npc

`Actor` type `npc`. Data model `module/data/actor-npc.mjs`. An NPC has: role, threat tier, HP, DR, Speed, attacks per round, actions and traits. Skills are optional (R-25). NPCs have no Challenge Rating (R-15).

| Field                                         | Type                                              | Default      | Meaning                                                                                               | Status                           |
| --------------------------------------------- | ------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------- | -------------------------------- |
| `role`                                        | `""`, `brute`, `striker`, `controller`, `support` | `""`         | Combat role. Empty = a non-combatant or not set.                                                      | new                              |
| `threatTier`                                  | `minion`, `standard`, `elite`, `boss`             | `"standard"` | Threat tier (R-15). Replaces `details.challenge`.                                                     | new                              |
| `disposition`                                 | disposition enum                                  | `"neutral"`  | Attitude to the party. Kept in step with the token's disposition.                                     | changed (was `stance`)           |
| `attributes.hp.value` / `.max`                | integer ≥ 0                                       | `15` / `15`  | Current and maximum HP. The GM sets `max`. NPCs are out at 0 HP; there is no unconscious band (R-16). | kept                             |
| `attributes.dr`                               | integer ≥ 0                                       | `0`          | DR, set by the GM.                                                                                    | kept                             |
| `attributes.speed`                            | integer ≥ 0                                       | `3`          | Squares per Move.                                                                                     | changed (was `movement`)         |
| `attributes.actions`                          | integer ≥ 0                                       | `3`          | Actions per turn. How NPC actions interact with attacks per round is still in playtesting (Q18).      | kept                             |
| `attributes.attacksPerRound`                  | integer ≥ 1                                       | `1`          | Attacks the NPC makes per round.                                                                      | new                              |
| `attributes.heroDice.value` / `.max`          | integer 0–10                                      | `0` / `0`    | Optional pool, for Bosses only (R-08).                                                                | changed (was `herodice`)         |
| `actions[]`                                   | list of NPC actions (below)                       | `[]`         | What the NPC does on its turn.                                                                        | changed (was `combat.attacks[]`) |
| `traits[]`                                    | list of perks (§2.3)                              | `[]`         | Passive features.                                                                                     | new                              |
| `abilities.<ability>.dc`, `skills.<skill>.dc` | integer 8–30                                      | `20`         | Optional. The sheet shows only abilities and skills changed from 20.                                  | kept                             |
| `details.size`                                | size enum                                         | `"medium"`   | Token footprint. v1 adds `choices` validation.                                                        | changed (validated)              |
| `details.biography`                           | HTML                                              | `""`         | Notes.                                                                                                | kept                             |
| `meta.faction` / `meta.tags`                  | string / string[]                                 | `""` / `[]`  | GM organisation.                                                                                      | kept                             |

**NPC action**, `actions[]` entry:

| Field       | Type                         | Default   | Meaning                                                                                             |
| ----------- | ---------------------------- | --------- | --------------------------------------------------------------------------------------------------- |
| `id`        | string(16)                   | random    | Stable entry id.                                                                                    |
| `name`      | string                       | `""`      | Action name.                                                                                        |
| `kind`      | `melee`, `ranged`, `special` | `"melee"` | `melee`/`ranged` are attacks. `special` is anything else (an area effect, a buff).                  |
| `dc`        | integer 1–30 or `null`       | `11`      | The action DC the NPC's attack must beat, rolled d20 like a check. `null` for actions with no roll. |
| `damage`    | dice formula or `""`         | `""`      | Damage on a hit.                                                                                    |
| `effect`    | string                       | `""`      | Short effect note (e.g. "knocks the target down").                                                  |
| `statusIds` | status id[]                  | `[]`      | Statuses applied on a hit (§8).                                                                     |

---

## 5. Items: origins

`race`, `class` and `background` share the origin parts. Lists the template doesn't use stay empty, which lets GMs build origins that bend the guidelines (09 GM workshop). Origins are applied to the character in `prepareDerivedData`.

### 5.1 race

| Field                                                             | Type                            | Default                        | Meaning                                                                        | Status                                           |
| ----------------------------------------------------------------- | ------------------------------- | ------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------ |
| `size`                                                            | size enum                       | `"medium"`                     | Token footprint.                                                               | kept                                             |
| `age.maturity` / `age.max`                                        | integer / integer ≥ 1 or `null` | `18` / `100`                   | Flavor. `age.max: null` = ageless or unknown.                                  | changed (`max` nullable; widening, no migration) |
| `speed`                                                           | integer ≥ 1                     | `3`                            | Squares per Move (R-35: "Speed").                                              | changed (was `movement`)                         |
| `hpBonus`                                                         | integer                         | `0`                            | Extra max HP. No published race uses it; it's kept for homebrew (R-14).        | kept                                             |
| `abilityModifiers[]`                                              | §2.1                            | `[]`                           | Ability DC changes.                                                            | kept (`choice` added)                            |
| `skillModifiers[]`                                                | §2.2                            | `[]`                           | Rare for races.                                                                | kept                                             |
| `drBonus[]`                                                       | §2.4                            | `[]`                           | Innate DR (R-10: +2 as written).                                               | new                                              |
| `perks[]`                                                         | §2.3                            | `[]`                           | Racial traits.                                                                 | new (replaces `racialTrait`)                     |
| `oncePerRound[]`                                                  | §2.5                            | `[]`                           | Racial once-per-round abilities.                                               | changed (was `oncePerturn`)                      |
| `heroDiceAbilities[]`                                             | §2.6                            | `[]`                           | Racial Hero Dice abilities.                                                    | kept                                             |
| `config.hasAbilities` / `hasSkills` / `hasAction` / `hasHeroDice` | boolean                         | `true`/`false`/`false`/`false` | Which sections the race sheet shows. `hasAction` = the once-per-round section. | kept                                             |
| `config.editMode` / `config.showSidebar`                          | boolean                         | —                              | **Removed.** This is sheet-window state, not game data (D-13).                 | removed (§11)                                    |
| `description`                                                     | HTML                            | `""`                           | Description.                                                                   | kept                                             |

### 5.2 class

| Field                 | Type   | Default | Meaning                                                                                       | Status                      |
| --------------------- | ------ | ------- | --------------------------------------------------------------------------------------------- | --------------------------- |
| `role`                | string | `""`    | The party role in a few words.                                                                | kept                        |
| `skillModifiers[]`    | §2.2   | `[]`    | Class skills. The usual shape is one `base` −2 and two `related` −1 (validator warning only). | kept                        |
| `oncePerRound[]`      | §2.5   | `[]`    | Usually one.                                                                                  | changed (was `oncePerturn`) |
| `heroDiceAbilities[]` | §2.6   | `[]`    | Usually two.                                                                                  | kept                        |
| `perks[]`             | §2.3   | `[]`    | Passive features.                                                                             | new                         |
| `abilityModifiers[]`  | §2.1   | `[]`    | Unused by the template; kept for homebrew.                                                    | kept                        |
| `description`         | HTML   | `""`    | Description.                                                                                  | kept                        |

There is no class progression (R-30).

### 5.3 background

| Field                                                         | Type               | Default | Meaning                                                                                  | Status         |
| ------------------------------------------------------------- | ------------------ | ------- | ---------------------------------------------------------------------------------------- | -------------- |
| `roleplaying`                                                 | string             | `""`    | History hook: where the character learned these skills.                                  | kept           |
| `skillModifiers[]`                                            | §2.2               | `[]`    | Usually one `base` −2 and one `related` −1.                                              | kept           |
| `perks[]`                                                     | §2.3               | `[]`    | Narrative perks (contacts, regional knowledge).                                          | new            |
| `startingGear[]`                                              | string[] (UUIDs)   | `[]`    | Signature starting items. Starting gear is the GM's decision (R-24); this only suggests. | new            |
| `oncePerRound[]`, `heroDiceAbilities[]`, `abilityModifiers[]` | §2.5 / §2.6 / §2.1 | `[]`    | Unused by the template; kept for homebrew.                                               | changed / kept |
| `description`                                                 | HTML               | `""`    | Description.                                                                             | kept           |

---

## 6. Items: derp, weapon, armor, gear

### 6.1 derp

A Derp is a flaw. Some carry a situational DC change, others are purely behavioral. Leaning into a Derp earns a Hero Die **from the GM** (R-42). The item stores no award data.

| Field                              | Type                                                                      | Default        | Meaning                                                                                                                                                                            | Status                                                       |
| ---------------------------------- | ------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `mechanic`                         | `situational`, `behavioral`, `complication`, `narrativeHook`, `threshold` | `"behavioral"` | What kind of Derp it is. `situational` Derps have a `dcModifier`.                                                                                                                  | new                                                          |
| `dcModifier`                       | integer, signed                                                           | `0`            | DC change when the Derp's condition applies (R-03: e.g. −2 = easier). `0` = none. Applied per roll when the roller ticks the Derp in the roll dialog. Never applied automatically. | changed (replaces `hasBonus` + unsigned `bonusValue`, S1-09) |
| `scope.abilities` / `scope.skills` | ability[] / skill[]                                                       | `[]` / `[]`    | Which checks the `dcModifier` can apply to. Both empty = any check.                                                                                                                | new                                                          |
| `condition`                        | string                                                                    | `""`           | When the `dcModifier` applies, in a few words.                                                                                                                                     | changed (was `bonusCondition`)                               |
| `drag`                             | string                                                                    | `""`           | The behavioral drag, in a few words.                                                                                                                                               | new                                                          |
| `description`                      | HTML                                                                      | `""`           | Description.                                                                                                                                                                       | kept                                                         |
| `earnsHeroDie`                     | —                                                                         | —              | **Removed.** Every Derp can earn a Hero Die; the GM decides when (R-42).                                                                                                           | removed                                                      |

### 6.2 weapon

| Field            | Type                             | Default      | Meaning                                                                                             | Status                                       |
| ---------------- | -------------------------------- | ------------ | --------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `tier`           | integer 1–5                      | `1`          | Item tier. It sets the damage ceiling, property budget and availability (R-29).                     | kept                                         |
| `category`       | weaponCategory                   | `"melee"`    | `melee` uses Melee. `missile` and `gun` use Shooting (R-11).                                        | changed (`missile` added)                    |
| `damage`         | dice formula                     | `"1d4"`      | The damage roll. Dice d2, d3, d4, d6, d8, d10, d12 only.                                            | kept                                         |
| `range`          | rangeBand                        | `"adjacent"` | Range band. Melee weapons are `adjacent`. Attacks beyond the band, up to double, are harder (R-11). | new                                          |
| `readied`        | `primary`, `secondary`, `stowed` | `"stowed"`   | Ready slot, for the ready-limit warnings. It doesn't block attacks.                                 | new                                          |
| `properties[]`   | §2.8                             | `[]`         | Properties. Weapon registry keys or `custom`.                                                       | changed                                      |
| `description`    | HTML                             | `""`         | Description.                                                                                        | kept                                         |
| `damageCeiling`  | integer                          | —            | Highest damage allowed for the tier and category (item creation rules).                             | derived (replaces the wrong `defaultDamage`) |
| `propertyBudget` | `{ used, max }`                  | —            | Non-free properties against the tier's budget.                                                      | derived (new)                                |
| `hands`          | 1 or 2                           | —            | `2` when the item has the `twoHanded` or `heavy` property.                                          | derived (new)                                |

Attacks use the actor's skill for the category. Unarmed attacks are built in and aren't stored as an item.

### 6.3 armor

| Field            | Type                   | Default | Meaning                                                               | Status                         |
| ---------------- | ---------------------- | ------- | --------------------------------------------------------------------- | ------------------------------ |
| `tier`           | integer 1–5            | `1`     | Item tier.                                                            | kept                           |
| `dr.value`       | integer 0–10           | `1`     | DR. By default it equals the tier.                                    | changed (was the integer `dr`) |
| `dr.appliesTo`   | `all` or an attackType | `"all"` | Armor DR can cover one attack type only (e.g. "+2 against shooting"). | new                            |
| `drBonus[]`      | §2.4                   | `[]`    | Extra conditional DR on top.                                          | new                            |
| `properties[]`   | §2.8                   | `[]`    | Properties. Armor registry keys or `custom`.                          | changed                        |
| `equipped`       | boolean                | `false` | Worn. One armor at a time (R-10). Equipping a second asks to swap.    | kept                           |
| `description`    | HTML                   | `""`    | Description.                                                          | kept                           |
| `propertyBudget` | `{ used, max }`        | —       | As for weapons.                                                       | derived (new)                  |

### 6.4 gear (new item type)

Tools, consumables and general adventuring gear. There's no carry weight. Ready limits are warnings only.

| Field                      | Type                                     | Default     | Meaning                                                               |
| -------------------------- | ---------------------------------------- | ----------- | --------------------------------------------------------------------- |
| `category`                 | `tool`, `consumable`, `general`, `relic` | `"general"` | Kind of gear.                                                         |
| `essential`                | boolean                                  | `false`     | Counts toward the 3–5 essential tools a character has ready.          |
| `uses`                     | §2.7                                     | `{0, 0}`    | Limited uses. `max: 0` = untracked (the default).                     |
| `checkModifier.skills`     | skill[]                                  | `[]`        | Checks the item makes easier or harder when used.                     |
| `checkModifier.dcModifier` | integer, signed                          | `0`         | The DC change for those checks (R-03, R-19: expressed as Difficulty). |
| `effect`                   | string                                   | `""`        | Short mechanical effect.                                              |
| `description`              | HTML                                     | `""`        | Description.                                                          |

---

## 7. Property registry

**Public data (D-23).** Mechanics (keys, labels, tier floors, numbers) are public in `module/registry/`. Rules text and effect descriptions are never in public files; effect text reaches the UI only through the optional `propertyText`/`statusText` hook below.

**Source of truth:** `module/registry/properties.mjs` (exported on `CONFIG.STORYFORM.properties`). It holds **31 weapon** and **28 armor** properties. Weapons and armor have separate records, even where the key is the same (`fragile`, `reinforced`, `strengthGated`, `cybernetic`, `arcaneBound`, `servoAssisted`), because their effects differ. Effect text is not in the registry or this document. It lives in the private content source.

**Record shape:**

| Field          | Type                                                                        | Meaning                                                                                   |
| -------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `key`          | string                                                                      | Stable camelCase key, stored in `properties[].key`.                                       |
| `itemType`     | `weapon`, `armor`                                                           | Which item type it belongs to.                                                            |
| `group`        | `attribute`, `utility`, `combat`, `requirement`, `oncePerRound`, `heroDice` | Property group.                                                                           |
| `minTier`      | integer 1–5                                                                 | The lowest tier the property may appear on.                                               |
| `rarity`       | `common`…`legendary`                                                        | Rarity name derived from `minTier` (1 common, 2 uncommon, 3 rare, 4 exotic, 5 legendary). |
| `applies`      | weaponCategory[]                                                            | Weapon categories it fits. Empty for armor.                                               |
| `isFree`       | boolean                                                                     | `true` for requirement properties: they don't count against the property budget.          |
| `activation`   | `passive`, `oncePerRound`, `heroDice`                                       | How it's used.                                                                            |
| `heroDiceCost` | `{ min, isVariable }` or `null`                                             | For Hero Dice properties: the minimum cost, and whether more can be spent.                |
| `label`        | i18n key                                                                    | Display name.                                                                             |

**Added later (E42, property automation):** per-property automation hooks and parameters. Those read their numbers from `RULES` (e.g. `RULES.piercingDR`).

**Effect text hook (optional, D-22).** The system ships no effect text. A content module may fill `CONFIG.STORYFORM.propertyText[itemType][key]` and `CONFIG.STORYFORM.statusText[id]` at `setup`, keyed exactly like `properties.byKey` and `statusesById`. Each value is an HTML string. Sheets and tooltips show it when present and fall back to the label alone when it's absent. The system creates both objects empty at `init`. Code reading them lands with E42.

**CONFIG shape:** `CONFIG.STORYFORM.properties = { groups[], rarities[], weapon[], armor[], byKey: { weapon: {key: record}, armor: {...} } }`. Modules may add records at `init` (add to the lists and to `byKey`), using keys prefixed with their module id to avoid clashes.

---

## 8. Status registry and modifier targets

**Source of truth:** `module/registry/statuses.mjs` (exported on `CONFIG.STORYFORM.statuses` and `statusesById`). It holds **18 statuses**: the 17 standard ones (including `imbalanced` and `unconscious`) plus `dead`. Ids: `bleeding`, `prone`, `pinned`, `stunned`, `imbalanced`, `disoriented`, `rattled`, `vulnerable`, `slowed`, `poisoned`, `restrained`, `weakened`, `exhausted`, `confused`, `silenced`, `charmed`, `unconscious`, `dead`. Paired names (e.g. Bleeding / Burning) are one status with an `aliases` entry.

**Record shape:**

| Field           | Type                                       | Meaning                                                                                                                                                                                          |
| --------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`            | string                                     | Stable camelCase id. It's also the token HUD status id and the ActiveEffect `statuses` entry (E27).                                                                                              |
| `label`         | i18n key                                   | Display name, including any paired name.                                                                                                                                                         |
| `aliases`       | string[]                                   | Paired names, for search and reskinning.                                                                                                                                                         |
| `expiry`        | `{ type, rounds?, rest? }`                 | `type` ∈ `endOfTurn`, `endOfNextTurn`, `rounds`, `rest`, `none`. Turns are always the **affected** creature's own turns: `endOfTurn` = the end of its next own turn after the status is applied. |
| `clearedBy`     | list                                       | Ways to end it early: `{ method, byAlly?, skill?, ability?, timing? }`, `method` ∈ `action`, `actionAndCheck`, `check`, `move`, `healing`, `combatEnd`, `damageFromSource`, `treatment`.         |
| `ongoingDamage` | `{ formula, timing, ignoresDR }` or `null` | Damage at the start of the target's turn. General DR never reduces it (R-22).                                                                                                                    |
| `effects`       | list of `{ target, value }`                | Mechanical effects, as modifier targets (below).                                                                                                                                                 |
| `automation`    | `full`, `partial`, `chatOnly`              | `full` = the system applies every effect. `partial` = some effects are left to the GM. `chatOnly` = behavioral; posted for the GM (D-18).                                                        |

**Status rules the system enforces (R-22):** reapplying a status refreshes it and doesn't stack. A player character can have at most `RULES.maxStatusEffects` (2) at once: applying a third warns the GM, who chooses which to drop.

### Modifier targets

These abstract targets are what statuses (and later perks and items) change. The modifier pipeline (E08a) maps each one to a field on the derived `system.mod` tree and its ActiveEffect change key. This list is the interface between the registry and the pipeline.

| Target                     | Value        | Meaning                                                                                                                                    |
| -------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `dc.all`                   | integer      | DC change on every d20 check the actor makes.                                                                                              |
| `dc.physical`              | integer      | DC change on checks using Strength or Dexterity, or their skills.                                                                          |
| `dc.ranged`                | integer      | DC change on ranged attacks and Shooting checks.                                                                                           |
| `dc.attack`                | integer      | DC change on the actor's attack rolls.                                                                                                     |
| `dc.strength`              | integer      | DC change on Strength checks and Strength-group skills.                                                                                    |
| `dc.againstTarget`         | integer      | DC change on attacks made **against** the actor (e.g. −2 = easier to hit).                                                                 |
| `speed.multiplier`         | number       | Multiplies Speed. Each halving effect applies separately, so two halvings give a quarter (R-45). Rounded down once, after all multipliers. |
| `speed.set`                | integer      | Sets Speed (e.g. 0). It wins over multipliers.                                                                                             |
| `actions.delta`            | integer      | Change to actions this turn.                                                                                                               |
| `actions.set`              | integer      | Sets actions (e.g. 0).                                                                                                                     |
| `reaction.lost`            | boolean      | The actor can't take Reactions.                                                                                                            |
| `heroDice.blocked`         | boolean      | The actor can't spend Hero Dice.                                                                                                           |
| `damageDealt.multiplier`   | number       | Multiplies damage the actor deals with physical attacks (rounded down).                                                                    |
| `damageTaken.bonusFormula` | dice formula | Extra damage added to successful attacks against the actor.                                                                                |

The target list and merge rules are implemented as `MODIFIER_TARGETS` in `module/rules/modifiers.mjs` (the single source of truth; the registry re-exports its keys). Active Effect change keys are `system.mod.<target>` (see `docs/ACTIVE_EFFECTS.md`).

**Planned (not in v1):** a `speed.delta` target (flat change in squares, adds) for effects such as Heavy or Cumbersome (−1 Speed). It applies **before** halving: Speed = floor((base + `speed.delta`) × `speed.multiplier`), unless `speed.set` wins. It arrives with E42 and is a minor contract change.

When several sources change the same target: DC changes and `actions.delta` **add**. Multipliers **multiply** (R-45: halving effects stack; round down once at the end). `set` values take the **lowest**. Booleans are true if **any** source sets them. **One status applies at most once to a given check**, even if more than one of its targets matches that check.

---

## 9. Runtime state (not stored on documents)

Some state belongs to a fight or a roll, not to a character. It never goes in `system` data.

| State                                                                    | Where                              | Shape                                                                                                                                                                                   | Reset                                                                                                               |
| ------------------------------------------------------------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Per-round use                                                            | `Combatant.flags.storyform.round`  | `{ actionsUsed, attacksMade, reactionUsed, used: string[] }`, where `used` holds refs `"<itemUuid>#<entryId>"` (abilities) or `"<itemUuid>#property:<key>"` (once-per-round properties) | At the start of the combatant's turn (abilities and actions). `reactionUsed` resets at the start of their turn too. |
| Free attacks                                                             | Not counted                        | Free attacks don't add to `attacksMade` (R-44).                                                                                                                                         | —                                                                                                                   |
| Roll results and boosts                                                  | `ChatMessage.flags.storyform.roll` | Defined by the roll engine (E21/E22).                                                                                                                                                   | —                                                                                                                   |
| Per-combat property state (Reactive, Deflective, Reinforced vs Piercing) | `Combatant.flags.storyform.combat` | `{ spent: string[] }` refs as above                                                                                                                                                     | When combat ends.                                                                                                   |

**Outside combat** there's no round, so "used this round" isn't tracked and Use only spends the cost and posts the card.

**No award requests (R-42):** there is no flag, message type or socket request for players to earn or request Hero Dice.

---

## 10. Validation

Two levels:

- **Schema validation (Foundry):** types, enums (`choices`), integer ranges. Invalid data is rejected.
- **Content warnings (sheet and content validator):** guidelines the GM may bend. These warn but never block.

| Check                                                                                                               | Level                                         | Where                         |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------- |
| Damage formula uses only the allowed dice, and its highest roll is within the tier's ceiling for its category       | warn                                          | weapon sheet, validator       |
| Non-free property count ≤ tier                                                                                      | warn                                          | weapon/armor sheet, validator |
| Each property's `minTier` ≤ item tier                                                                               | warn                                          | sheet, validator              |
| Each weapon property's `applies` includes the weapon's category                                                     | warn                                          | sheet, validator              |
| Every non-`custom` property key exists in the registry for that item type                                           | **error** in the validator, warn on the sheet | validator, sheet              |
| Armor `dr.value` = tier                                                                                             | warn                                          | validator                     |
| Class: one `base` −2 and two `related` −1 skill modifiers. Background: one −2 and one −1. Race: −2 and −1 abilities | warn                                          | validator                     |
| Skill-point budget per ability (after race, R-04)                                                                   | warn                                          | character sheet               |
| Ability total below the soft floor (R-05)                                                                           | warn                                          | character sheet               |
| More than 2 statuses on a PC (R-22)                                                                                 | warn                                          | status apply                  |
| Public text fields contain no long rules passages (D-22)                                                            | **error**                                     | validator                     |

**Build-time checks for the content pipeline (E10, content validator only):** asserted pack counts, duplicate slugs or `_id` collisions, `startingGear` UUIDs and NPC `statusIds` that don't resolve, and a missing `flags.storyform.source` on private-module documents are **errors**. A `missile` or `gun` weapon with `range: "adjacent"` is a **warning**.

---

## 11. Migration map: 0.2.6 → contract v1

`schemaVersion` (world setting) records the last migration applied. Each step runs once, GM only, on world actors, items, unlinked tokens and unlocked compendia, and also as `migrateData()` on every model so old data loads safely. Every step is idempotent.

| Step (`schemaVersion`) | Story | Old                                                        | New                                                                                                                                                                                 |
| ---------------------- | ----- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1                      | S1-06 | `oncePerturn[]` (race, class, background)                  | `oncePerRound[]`. One rename, no intermediate name.                                                                                                                                 |
| 2                      | S1-09 | derp `hasBonus`, `bonusValue` (unsigned), `bonusCondition` | `dcModifier` = `hasBonus ? −bonusValue : 0`, `condition` = `bonusCondition`. Old fields removed. `earnsHeroDie` removed.                                                            |
| 3                      | E20   | race `movement`, NPC `attributes.movement`                 | race `speed`, NPC `attributes.speed`                                                                                                                                                |
| 3                      | E20   | `attributes.herodice` (character, NPC)                     | `attributes.heroDice`. Schema max widened to 10.                                                                                                                                    |
| 3                      | E20   | character `attributes.hp.max`                              | `attributes.hp.bonus` = `max(0, old max − 15)`. `max` becomes derived.                                                                                                              |
| 3                      | E20   | character `attributes.dr` (stored, always overwritten)     | removed. `attributes.drBonus` = 0. `dr` is derived.                                                                                                                                 |
| 3                      | E20   | character `details.personality` (string)                   | `details.traits` = `[personality]` if not empty, else `[]`                                                                                                                          |
| 3                      | E20   | race `racialTrait {hasTrait, name, description}`           | appended to `perks[]` when `hasTrait` or `name` is set                                                                                                                              |
| 3                      | E20   | `oncePerRound[].cost`                                      | `actionCost` (0 → 1, otherwise kept). Every once-per-round entry, Hero Dice ability and NPC action gets an `id`.                                                                    |
| 3                      | E20   | weapon/armor `properties[] {name, description}`            | `{ key, name, value: null, notes }`. `key` = the registry key whose label matches `name` (case and punctuation insensitive), else `custom`. A GM report lists the `custom` matches. |
| 3                      | E20   | armor `dr` (integer)                                       | `dr { value, appliesTo: "all" }`                                                                                                                                                    |
| 3                      | E20   | NPC `stance`                                               | `disposition`                                                                                                                                                                       |
| 3                      | E20   | NPC `details.challenge`                                    | removed (R-15). `threatTier` = `standard`.                                                                                                                                          |
| 3                      | E20   | NPC `combat.attacks[] {name, damage, skill}`               | `actions[] {id, name, kind, dc, damage, effect: "", statusIds: []}`. `kind` = `ranged` if `skill` is `shooting`, else `melee`. `dc` = that skill's DC on the NPC (or 11 if unset).  |
| 3                      | E20   | weapon `defaultDamage` (derived)                           | removed. Use `damageCeiling`.                                                                                                                                                       |
| 4                      | E40   | race `config.editMode`, `config.showSidebar`               | removed (sheet state, D-13)                                                                                                                                                         |

Step 3 is one migration with several parts, so the E20 work lands together. If E20 is split, it becomes steps 3a/3b with consecutive numbers.

---

## 12. Contract decisions log

| #    | Decision                                                                                                         | Why                                                                                                                  |
| ---- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| C-01 | Status and property effects use **abstract modifier targets** (§8), not ActiveEffect keys.                       | The registry can freeze before the pipeline (E08a) picks its field paths. The pipeline owns the mapping.             |
| C-02 | **Entry ids** on once-per-round and Hero Dice abilities and on NPC actions.                                      | Runtime "used this round" state needs a stable reference. Array indexes shift when entries are reordered or deleted. |
| C-03 | Weapons and armor have **separate property records** for shared keys.                                            | Their effects differ between the weapon and armor versions.                                                          |
| C-04 | `properties[].key = "custom"` plus `name` allows homebrew and reskins.                                           | The rules present properties as examples to reskin.                                                                  |
| C-05 | Derp DC changes apply only when the roller ticks them.                                                           | Whether a Derp's situation applies is a judgment call (D-18).                                                        |
| C-06 | Character `hp.max`, `dr` and `speed` are **derived**.                                                            | Stored copies were silently overwritten (S0-11 finding). GMs adjust through `hp.bonus` and `drBonus`.                |
| C-07 | NPC abilities and skills stay as full objects, and the sheet hides untouched ones.                               | Sparse objects aren't practical with `SchemaField`, and this needs no migration.                                     |
| C-08 | No player award-request data anywhere.                                                                           | R-42: only the GM awards Hero Dice.                                                                                  |
| C-09 | Status and property mechanics are public data in `module/registry/`; effect text only via the private text hook. | D-23 (Rules Owner, 2026-12-22).                                                                                      |
| C-10 | Speed multipliers stack: each halving applies separately, rounded down once at the end.                          | R-45 (Rules Owner, 2026-12-22). E08a implements the merge.                                                           |
