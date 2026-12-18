# Storyform regression checklist

Run before every release, on the Foundry build recorded in the results table.
Steps are short on purpose: do the action, compare with **Expected**, mark ✅ / ❌ / ⏭ (skipped).
Keep the browser console (F12) open the whole time. "Console clean" means **no new red errors and no `Storyform |` log lines** (from 0.2.6 on, debug logging is off).

- **Test world:** a throwaway world, or a *copy* of a real world. Never a live campaign world.
- **Test data:** run the fixture macro `tests/fixtures/s0-fixture.js` as GM. It creates one of each document type and skips anything that already exists. The names below ("fixture character", "Test Race A", …) are the ones it prints.
- **Logins:** a GM, plus one **non-owner player** (it owns the fixture character only).
- **Rule references (R-xx)** point to the owner's rulings log. They are cited so a failing step can be traced to the rule it checks.

Key expected values (current rulings):

| Value | Expected | Ruling |
|---|---|---|
| Success | the roll **total is greater than** the DC (equal fails) | R-01 |
| New character Hero Dice | **5 / 5** | R-08 |
| New NPC Hero Dice | **0 / 0** (from 0.2.6; a GM may give a Boss `max > 0`) | R-08 |
| Multi-attack penalty | +0 / +2 / +4 DC for attacks 1 / 2 / 3 | R-xx combat (not exposed in the UI yet) |
| Skill and ability DC floor | 8 for entered values | schema |

---

## Part 1 · Core checklist (14 steps, about 30 min)

| # | Area | Do this | Expected |
|---|---|---|---|
| C1 | Load | Open the world. Create a new character and a new NPC from the Actors sidebar. | Both open on the **Storyform** sheets. Character Hero Dice **5/5**, NPC **0/0** (R-08). Console clean. |
| C2 | Character DCs | On the character, change Brawling DC 20 → 15, then try to type 5 in any skill DC. | The skill-points counter for Strength updates. 5 is refused (a validation notice, value stays at its previous number). If points are overspent, a warning appears but the value saves. |
| C3 | Origins | Drag the fixture class, background and **Test Race A** from the Items sidebar onto the character. Then drag **Test Race B**. Then drag the character's own race inside its sheet. | Names appear in the header. Race B asks before replacing A (0.2.6+), and on confirm A is gone and B is present. Dragging the owned race changes nothing. |
| C4 | Weapon/armor save | Open the fixture weapon: change Tier, Damage and a property name, then add and delete a property. Close and reopen. Do the same on the fixture armor (Tier, DR, a property). | Every value persists. Console clean. Each change produces one update. |
| C5 | Armor → DR | On the character's Gear tab, equip one armor, then a second one. | DR = that armor's DR with one equipped. Two equipped → DR 0 (current behaviour, known). DR is read-only text (0.2.6+). |
| C6 | Skill roll | Click a skill. Try: Cancel, the window X, roll with 0 Hero Dice, roll with 3. Repeat one roll in each roll mode (Public / GM / Blind / Self) from the chat controls. | Cancel and X do nothing. The card shows `DC n`, and the outcome follows **total > DC** (R-01). Spending 3 lowers Hero Dice by 3, and the card shows "+3d6 Hero". Note how each roll mode looks. |
| C7 | Ability check | Click each of the four ability names. | The card shows "<Ability> Check" and that ability's DC. |
| C8 | Attack | On the Gear tab, click the attack icon on a weapon until you get a hit and a miss. Clear the weapon's Damage field and attack again. | A hit posts a damage card (weapon formula; a natural 20 shows "(formula) * 2"). A miss posts no damage. A blank damage field uses the tier default (0.2.6+), with no console error. |
| C9 | Hero Dice buttons | Press − until 0, then once more. Press + until 5, then once more. | At 0: warning "No Hero Dice remaining". At 5: warning "Already at maximum". Never below 0 or above 5. |
| C10 | NPC | Edit every NPC field. Run `game.storyform.rollSkill(game.actors.getName("<NPC name>"), "stealth")` in the console. | Fields save. The card shows a real DC (not `NaN`) and a real outcome (0.2.6+). |
| C11 | Item sheets | Open every item sheet type (weapon, armor, class, race, background, derp). Click the portrait on each, and any header buttons. | All open with no console errors. The portrait opens a file picker (race: only in edit mode). There is no broken gear button (0.2.6+). |
| C12 | Combat (smoke) | Add the character and NPC to a combat, roll initiative, advance two rounds, set the character's HP to 3, then 0. | No console errors. (Side initiative and unconscious/dead are not automated yet, so just record what you see.) |
| C13 | Player client | Log in as the non-owner player. Open the fixture character and the NPC. | The player can edit and roll on the character. The NPC is read-only or hidden per permissions. No errors. |
| C14 | Persistence | Reload the browser (F5) and reopen everything you edited. | All data is intact, including biographies and once-per-turn entries. |

---

## Part 2 · 0.2.6 hotfix checks (H1–H9)

On **0.2.5** these show the bug (the baseline in Session A). On **0.2.6** the "Expected" column must pass (Session B).
Full step-by-step scripts per story: `tests/scripts/S0_STORY_TESTS.md`.

| # | Story | Do this | Bug on 0.2.5 | Expected on 0.2.6 |
|---|---|---|---|---|
| H1 | S0-04 | In the console: `Handlebars.helpers.concat("a","b")`. Open a character sheet. | Returns `"ab[object Object]"`. The console fills with `Storyform |` lines. | Returns `"ab"`. No `Storyform |` lines. The armor equip icon still shows on the Gear tab. |
| H2 | S0-05 | Open the fixture weapon. Change Tier, Damage and a property name, with the console open. Close and reopen. Repeat on the armor. | Errors, double updates or lost edits (suspected). | Each change saves once, with no errors. All values persist. |
| H3 | S0-06 | Open the fixture class (it has 2 once-per-turn entries). Edit its description, close, reopen. Check `game.items.getName("<class>").system.oncePerturn` in the console. Repeat on the background after adding one entry. | The list is emptied, or a validation error appears (suspected). **Data loss.** | Both entries are still there. The console array matches the screen. The section reads "Once per Round". |
| H4 | S0-07 | `game.storyform.rollSkill(game.actors.getName("<NPC>"), "stealth")`, then `game.storyform.rollAbilityCheck(game.actors.getName("<NPC>"), "str")`. | The card shows "DC NaN" and always Failure. | The card shows the NPC's DC (default 20; set Stealth 12 to check) and the outcome follows total > DC (R-01). |
| H5 | S0-08 | Create a new NPC. Open its sheet and roll a skill through the macro (dialog on). | 5/0 stored. The dialog offers "(5 available)". | 0/0. The dialog shows "(0 available)". A new character still shows 5/5 (R-08). |
| H6 | S0-09 | (a) The character owns Test Race A: drag it within its own sheet. (b) Drag Test Race B from the sidebar, press Cancel, then do it again and Confirm. | (a) Race A is deleted and nothing replaces it. (b) Race A is deleted silently. | (a) Race A stays. (b) The prompt says "Replace Test Race A with Test Race B?". Cancel → no change. Confirm → B present, A gone. Weapons and armor still drop normally. |
| H7 | S0-10 | On the NPC, class, background and derp sheets, look for the gear window control and click it. Click the portrait on all 8 sheet types (race in edit mode). Repeat the portrait click as the non-owner player. | "No handler for showConfig" error. The NPC and derp label reads "Race". Portrait clicks do nothing except on race. | No custom gear control (core's sheet-config control remains). Every portrait opens a file picker and saves the new image. As the player: nothing happens, no error. |
| H8 | S0-11 | Write a biography with a link on the character and the NPC. Close and reopen each. Then look at the character's DR and Speed. | The biography area is blank after reopening. Typing in DR reverts on the next render. Speed looks editable but isn't. | The biography shows formatted text with a working link (owner and observer). Character DR and Speed are read-only text. NPC DR and Speed stay editable. Layout matches the baseline screenshots. |
| H9 | S0-12 | Set the fixture weapon to Tier 2, Melee, and clear its Damage field and attack until a hit. Then set Damage to `2d` and attack. Hover the empty Damage field on a Tier 5 melee and a Tier 5 gun. | A blank field throws on `new Roll("")`, so no damage card. | Blank → the damage card uses **1d6** (tier default). `2d` → a localized warning, no console error, no damage card. Placeholders: Tier 5 melee **1d12**, Tier 5 gun **2d8**. |

---

## Results

Copy a block per release. Use ✅ / ❌ (+ issue number) / ⏭.

**Release under test:** ______ · **Foundry build:** ______ · **World:** fresh / copy of ______ · **Tester:** ______

| Step | 0.2.5 result | 0.2.6 result | Foundry build | Date | Notes / issue |
|---|---|---|---|---|---|
| C1 | | | | | |
| C2 | | | | | |
| C3 | | | | | |
| C4 | | | | | |
| C5 | | | | | |
| C6 | | | | | |
| C7 | | | | | |
| C8 | | | | | |
| C9 | | | | | |
| C10 | | | | | |
| C11 | | | | | |
| C12 | | | | | |
| C13 | | | | | |
| C14 | | | | | |
| H1 | | | | | |
| H2 | | | | | |
| H3 | | | | | |
| H4 | | | | | |
| H5 | | | | | |
| H6 | | | | | |
| H7 | | | | | |
| H8 | | | | | |
| H9 | | | | | |

**Severity for any ❌:** S1 blocker (data loss, world won't load, core roll wrong) · S2 major (feature broken, no workaround) · S3 minor (workaround exists) · S4 trivial. 0.2.6 ships with 0 S1 and 0 S2 open.
