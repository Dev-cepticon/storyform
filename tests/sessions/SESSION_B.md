# Session B · Verify 0.2.6 (Wed 23 Dec, 75 min + ≤ 15 min retest)

**Goal:** prove every hotfix story works on the finished `dev` build and that nothing else broke. This is story S0-13.

**Two passes:**
- **Pass 1 (about 55 min):** a **fresh world** with the fixtures. It is grouped by sheet, so each sheet is opened once.
- **Pass 2 (about 15 min):** a **copy of your real 0.2.5 world**, now on 0.2.6. Run the NPC Hero Dice macro twice, then a short smoke test.

**Script references:** "S0-xx #n" means row n of that story in `tests/scripts/S0_STORY_TESTS.md`, and "Cn" means core step n in `tests/REGRESSION.md`. The short text here is enough to run it. Open the full script only if something is unclear.
**Mark each line ✅ / ❌ / ⏭.** On a ❌, note what you saw and keep going. Triage happens afterwards.

---

## Setup (5 min)

1. Update the system folder to the current `dev` build (`system.json` shows 0.2.6 or the hotfix commit). Record the Foundry build.
2. Create a **new world** `storyform-qa-0.2.6` and launch it. Console (F12) open.
3. Run the fixture macro (`tests/fixtures/s0-fixture.js`, reset mode). Expect **11 documents**.
4. Create the `QA Player` user: **Owner** on `SF-QA Character`, **Observer** on `SF-QA NPC` and `SF-QA Weapon`.
5. Paste the snippet block at the top of `tests/scripts/S0_STORY_TESTS.md` (update counter + `sfChar` / `sfNpc`).

## Pass 1 · Fresh world

### A. Global (2 min)
| ✓ | Check | Expected | Ref |
|---|---|---|---|
| | `Handlebars.compile('{{concat "a" "b"}}')({})` | `"ab"` | S0-04 #1 |
| | Since loading, the console shows no `Storyform \|` lines and no red errors | Clean | S0-04 #2 |

### B. `SF-QA Character` (15 min)
| ✓ | Check | Expected | Ref |
|---|---|---|---|
| | Header Hero Dice; −/+ to 0 and to 5, one press past each end | 5/5 at start. Warnings at 0 and 5. Never outside 0–5. | C1, C9 (R-08) |
| | Click the Melee skill → Cancel; again → X; again → Roll with 0; again → spend 2 | Cancel/X do nothing. The card's DC equals the Melee DC shown on the sheet (8 before origin modifiers); success only if the total is greater than that DC (R-01). Spending 2 → Hero Dice −2, "+2d6 Hero". | C6, S0-07 #4 |
| | Click each ability name | "<Ability> Check" with that ability's DC | C7 |
| | Change Brawling DC 20 → 15 | The Strength skill-point counter updates | C2 |
| | Gear tab: the armor shield icon; unequip → DR 0; equip → DR 2 | The icon toggles. DR follows. DR and Speed are **text, not inputs**. Hovering DR shows the "From the one equipped armor…" tooltip. | S0-04 #3, S0-11 #5–6 |
| | Attack with `SF-QA Weapon` until you hit | The damage card uses the weapon formula | C8 |
| | Attack with `SF-QA Weapon (Blank Damage)` until you hit | The card uses **1d6**. No error. | S0-12 #2 |
| ⏭ | Same-actor drop: not reachable in the UI. Run the console check: (first run `const sfChar = game.actors.getName("SF-QA Character")`) `const sh = sfChar.sheet, race = sfChar.itemTypes.race[0], sort = sh._onSortItem; sh._onSortItem = async () => []; await sh._onDropItem(new DragEvent("drop"), race); sh._onSortItem = sort; sfChar.itemTypes.race.map(r => r.name)` — expect `["Elf"]`. On 0.2.5 Elf disappears. | Elf stays. No prompt. | S0-09 #1 |
| | Drag `Dwarf` from the sidebar → Cancel → again, X → again, **Confirm** | The prompt "Replace Elf with Dwarf?". Cancel/X → no change. Confirm → Dwarf; Speed 2; `sfChar.itemTypes.race.length` = 1 | S0-09 #2–4 |
| | Failed-create check: `globalThis.sfBlock = Hooks.on("preCreateItem", () => false);` → drag Elf → Confirm → `Hooks.off("preCreateItem", sfBlock);` | **Dwarf is still there** | S0-09 #5 |
| | Drag `SF-QA Armor` from the sidebar | Added, no prompt | S0-09 #7 |
| | Biography tab: close and reopen the sheet; click the link; click the editor's **edit (pencil) button**, make one word bold, click the editor's **Save** button, close and reopen the sheet | The text and link show; the link opens; the bold persists | S0-11 #1, #3 |
| | Click the portrait → choose another image | A file picker opens; the image saves | S0-10 #2 |
| | Compare with screenshots `A-SF-QA Character` and `A-SF-QA Character-bio` | Same layout except Speed/DR are plain numbers | S0-11 #8 |

### C. `SF-QA NPC` (10 min)
| ✓ | Check | Expected | Ref |
|---|---|---|---|
| | `sfNpc.system.attributes.herodice` | `{value: 0, max: 0}` | S0-08 #1 |
| | `game.storyform.rollSkill(sfNpc, "stealth")` → the dialog → Roll | "(0 available)". The card shows **DC 12**; success only if total ≥ 13 (R-01) | S0-08 #2, S0-07 #1 |
| | `game.storyform.rollAbilityCheck(sfNpc, "str")` | "Strength Check", **DC 14** | S0-07 #2 |
| | Set Stealth to 15, roll Stealth again | **DC 15** | S0-07 #3 |
| | Edit DR, Speed and the other fields; reopen | All saved (NPC DR and Speed stay editable) | S0-11 #7, C10 |
| | The header menu | No custom gear control, no "Race" label | S0-10 #1 |
| | Portrait → another image | The picker opens; it saves | S0-10 #2 |
| | Biography: reopen; click the link | Text and link show | S0-11 #2 |
| | Compare with screenshot `A-SF-QA NPC` | Same layout (NPC Speed/DR are still input boxes) | S0-11 #8 |
| | Create a brand-new character from the sidebar; hover Speed and DR | Hero Dice **5/5**; Speed shows "—"; DR 0; tooltips show where each value comes from | S0-08 #3, S0-11 #6b |

### D. `SF-QA Class` and `SF-QA Background` (12 min)
| ✓ | Check | Expected | Ref |
|---|---|---|---|
| | `game.items.getName("SF-QA Class").system.oncePerturn.length` | `2` | S0-06 #1 |
| | Open the class: the label reads **"Once per Round"**; both entries show | Editable boxes (name + description), a trash button each, an **Add action** button; no edit-mode switch | S0-06 #2 |
| | Edit the class name, then change the **Role** text and click away; close; reopen; rerun the length line | Still `2`, unchanged | S0-06 #3 |
| | Rename entry 1; reopen | Saved; entry 2 unchanged | S0-06 #4 |
| | Cost check: run the S0-06 #4b console line (sets entry 1 cost to 2), change the Role text, click away, then `sfClass.system.oncePerturn.map(e => e.cost)` | Entry 1 cost still **2** | S0-06 #4b |
| | Change the melee skill modifier value; then `game.items.getName("SF-QA Class").system.skillModifiers.map(m => m.skill + ":" + m.type)` | Saved; `melee:base`, `athletics:related`, `perception:related` (**related stays related**) | S0-05 #5b |
| | Keyboard: Tab to Add/Delete, press Enter | They work; Add reads "Add action"; trash buttons have the "Delete action" tooltip | S0-06 #6 |
| | The header menu; the portrait | No custom gear control; the picker opens and saves | S0-10 #1–2 |
| | Background: note `game.items.getName("SF-QA Background").system.skillModifiers.map(m => m.type)`, change a skill modifier value, rerun | Value saved; the types are unchanged (Primary/Related as shown) | S0-05 #5 |
| | Background: change **Roleplay Flavor**, click away; then add 2 entries, fill them in, delete the first; compare with `game.items.getName("SF-QA Background").system.oncePerturn` | The array matches the screen (2 entries) | S0-06 #5 |
| | Background header menu; portrait | Same as the class | S0-10 #1–2 |
| | Compare both with the Session A screenshots | Same layout except the "Once per Round" section is now a list with Add action | S0-11 #8 |

### E. Weapon, armor, derp, race (12 min)
| ✓ | Check | Expected | Ref |
|---|---|---|---|
| | `SF-QA Weapon`: change Tier, Category, Damage, a property name and description; read `sfUpdates` after each | +1 per change; no errors | S0-05 #2 |
| | Add, rename and delete properties; reopen | Matches the screen; all edits persist | S0-05 #3 |
| | The tier dropdown is filled; portrait → picker | Yes | S0-04 #4, S0-10 #2 |
| | `SF-QA Armor`: the same checks (Tier, DR, properties); portrait | +1 per change; persists; picker | S0-05 #4, S0-10 #2 |
| | `SF-QA Weapon (Blank Damage)`: placeholder → set Damage `2d` → attack from the character until a hit | Placeholder **1d6**. `2d` → a warning, no damage card, no red error | S0-12 #1, #3 |
| | Clear Damage, set Tier 5 | Placeholder **1d12** | S0-12 #4 |
| | `SF-QA Gun T5 (Blank Damage)`: the placeholder; then Tier 1; then Tier 4 | **2d8** → **1d8** → **1d12+1d2** | S0-12 #5 |
| | Tier 5 weapon with Damage `1d4` → attack until a hit | The card uses **1d4** | S0-12 #6 |
| | `SF-QA Derp`: tick **"Grants Situational Bonus"**; the **Bonus Condition** box appears; edit it; reopen; header menu; portrait | Saved; no custom gear control; picker | S0-05 #6, S0-10 #1–2 |
| | `Elf`: edit mode off → click portrait; edit mode on (wrench switch) → portrait; cog → tick "Once-Per-Turn Action" → Details tab → add an action → edit mode off | Off: nothing. On: picker. Section "Once per Round": editable with edit mode on, read-only cards with it off. (The drawer toggle still says "Once-Per-Turn Action". Not a failure.) | S0-10 #3, S0-06 #7 |

### F. As `QA Player` (5 min), in a second browser or a private window
| ✓ | Check | Expected | Ref |
|---|---|---|---|
| | Open `SF-QA Character`, roll one skill, edit a field | Works | C13 |
| | Open `SF-QA NPC` and `SF-QA Weapon` (Observer); click their portraits | Read-only. Nothing happens. No error. | S0-10 #4 |
| | View the NPC biography | The text shows | S0-11 #4 |
| | Paste the S0-08 macro into the **console** and run it | Refused (GM only) | S0-08 #9 |

### G. Persistence and combat smoke (4 min)
| ✓ | Check | Expected | Ref |
|---|---|---|---|
| | F5 reload; reopen the class, background, weapon and character | Everything you edited is still there | C14 |
| | Add the character and NPC to a combat; roll initiative; advance 2 rounds; set the character's HP to 3, then 0 | No errors (smoke only: no combat automation yet) | C12 |

## Pass 2 · Copy of your 0.2.5 world (15 min)

1. Back up your real world. Duplicate it as `storyform-qa-upgrade`, and launch the copy on the 0.2.6 build.
2. Pick one NPC and make it a Boss: Hero Dice max 2, value 2.
3. Paste the **counting snippet** from S0-08 step 5. Record the total **N**.
4. Run `tools/macros/fix-npc-herodice-0.2.6.js` as GM. It should report **N** changed. **Run it again:** it should report **0**.
5. Rerun the counting snippet: **0**. The Boss NPC is still **2/2**.
6. Open three existing characters, three NPCs and one of each item type you use. They open with no console errors, and their data looks as before (C1, C10, C11).
7. Open an existing class or background that had once-per-turn entries. Whatever is left survives an edit. (Entries already lost to the old bug can't come back. That is expected.)

## After the session

- Paste the ✓ columns (or a photo) into the S0-13 issue, and fill in the 0.2.6 column of `tests/REGRESSION.md`.
- **Triage (team):** S1/S2 failures get a fix and a ≤ 15 min retest of only the affected rows (same day, or Mon 28 Dec before Session C). S3/S4 go into new issues and the release notes' *Known issues*.
- **Exit:** 0 S1 and 0 S2 open → go to Session C.

**Foundry build:** ______ · **Date:** ______ · **Pass 1 world:** ______ · **Pass 2 world:** ______ · **N (macro):** ______ · **2nd run:** ______
