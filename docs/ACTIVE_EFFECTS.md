# Active Effect change keys

Storyform reads Active Effect changes whose key starts with `system.mod.` and folds them into a derived tree on every actor, `actor.system.mod`. Statuses (E27), perks and items use the same keys. The full field contract is `docs/SCHEMA.md` §8. The math lives in `module/rules/modifiers.mjs`.

## Keys

| Change key                            | Value               | Combines | Meaning                                                                     |
| ------------------------------------- | ------------------- | -------- | --------------------------------------------------------------------------- |
| `system.mod.dc.all`                   | integer             | add      | DC change on every d20 check the actor makes.                               |
| `system.mod.dc.physical`              | integer             | add      | DC change on Strength and Dexterity checks and their skills.                |
| `system.mod.dc.ranged`                | integer             | add      | DC change on ranged attacks and Shooting checks.                            |
| `system.mod.dc.attack`                | integer             | add      | DC change on the actor's attack rolls.                                      |
| `system.mod.dc.strength`              | integer             | add      | DC change on Strength checks and Strength skills.                           |
| `system.mod.dc.againstTarget`         | integer             | add      | DC change on attacks made **against** the actor (negative = easier to hit). |
| `system.mod.speed.multiplier`         | number              | multiply | Multiplies Speed. Halvings stack; rounded down once at the end.             |
| `system.mod.speed.set`                | integer             | lowest   | Sets Speed (e.g. 0). Wins over multipliers.                                 |
| `system.mod.actions.delta`            | integer             | add      | Change to actions per turn.                                                 |
| `system.mod.actions.set`              | integer             | lowest   | Sets actions per turn (e.g. 0). Wins over `delta`.                          |
| `system.mod.reaction.lost`            | `true`              | any      | The actor can't take Reactions.                                             |
| `system.mod.heroDice.blocked`         | `true`              | any      | The actor can't spend Hero Dice.                                            |
| `system.mod.damageDealt.multiplier`   | number              | multiply | Multiplies damage the actor deals with physical attacks.                    |
| `system.mod.damageTaken.bonusFormula` | dice formula, `1d4` | list     | Extra damage on successful attacks against the actor.                       |

DC changes follow the game's convention: positive is harder, negative is easier.

## How changes combine

- **The change mode is ignored.** Each key has one fixed rule (the "Combines" column). Pick **Add** for DC and action changes, **Multiply** for multipliers and **Override** for `true` or `set` values. Storyform rebuilds the tree after Foundry applies effects, so a different mode won't change the result.
- **Per source:** `actor.system.mod.sources["dc.physical"]` lists `{ id, label, value }` for each effect that contributed (the effect's id and name).
- **One effect counts once per check.** If one effect matches a check through two keys (say `dc.physical` and `dc.ranged` on a Shooting attack), only its larger change applies.
- **Not part of the totals:** situational DC changes aren't baked into `skills.*.total` or `abilities.*.total`. The roll adds them per check (the roll engine is E21). The GM's Difficulty and the multi-attack penalty are separate too.

## What uses the tree today (S1-07)

- Character Speed (`attributes.movement`) applies `speed.*`.
- Everything else is computed and available on `actor.system.mod` for the roll engine (E21), the Hero Dice controls (E25) and combat (E24). NPC Speed is a stored, editable field, so it isn't overwritten. E20 adds a stored base Speed.

## Example

An effect named "Mud", with change key `system.mod.speed.multiplier`, mode Multiply and value `0.5`, halves the character's Speed. Add a second halving effect and the Speed becomes a quarter of the base, rounded down.
