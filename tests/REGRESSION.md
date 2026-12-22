# Storyform regression checklist

Run before every release, on the Foundry build recorded in the results table.
Steps are short on purpose: do the action, compare with **Expected**, mark ✅ / ❌ / ⏭ (skipped).
Keep the browser console (F12) open the whole time. "Console clean" means **no new red errors and no `Storyform |` log lines** (from 0.2.6 on, debug logging is off).

- **Test world:** a throwaway world, or a *copy* of a real world. Never a live campaign world.
- **Test data:** run the fixture macro `tests/fixtures/s0-fixture.js` as GM (default `MODE="reset"` rebuilds the "SF-QA Fixtures" folders; `MODE="cleanup"` removes them). Its console table lists **11 documents**:
  - Items: `SF-QA Class` (2 once-per-turn entries), `SF-QA Background` (1 entry), `Elf`, `Dwarf` (+1 HP, movement 2), `SF-QA Weapon` (1d6, 2 properties), `SF-QA Weapon (Blank Damage)` (melee, Tier 2), `SF-QA Gun T5 (Blank Damage)`, `SF-QA Armor` (DR 2), `SF-QA Derp`.
  - Actors: `SF-QA Character` (owns Elf, the class, the background, both melee weapons, the armor equipped, the derp; Melee DC 8; biography with a link) and `SF-QA NPC` (Stealth DC 12, Str DC 14, attack "SF-QA Strike", Hero Dice at the schema default; biography with a link).
- **Logins:** a GM, plus one **non-owner player** (owner of `SF-QA Character` only), and **Observer** on `SF-QA NPC` and `SF-QA Weapon`.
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
| C3 | Origins | On the new character, drag `SF-QA Class`, `SF-QA Background` and `Elf` from the Items sidebar. Then drag `Dwarf`. | Names appear in the header. Dwarf asks before replacing Elf (0.2.6+, Yes/No buttons); on **Yes** Elf is gone and Dwarf is present (Movement 2). |
| C4 | Weapon/armor save | Open `SF-QA Weapon`: change Tier, Damage and a property name, then add and delete a property. Close and reopen. Do the same on `SF-QA Armor` (Tier, DR, a property). | Every value persists. Console clean. Each change produces one update. |
| C5 | Armor → DR | Drag `SF-QA Armor` onto the new character twice. On the Gear tab, equip one copy, then the second. | DR = that armor's DR with one equipped. Two equipped → DR 0 (current behaviour, known). DR is read-only text (0.2.6+). |
| C6 | Skill roll | Click a skill. Try: Cancel, the window X, roll with 0 Hero Dice, roll with 3. Repeat one roll in each roll mode (Public / GM / Blind / Self) from the chat controls. | Cancel and X do nothing. The card shows `DC n`, and the outcome follows **total > DC** (R-01). Spending 3 lowers Hero Dice by 3, and the card shows "+3d6 Hero". Note how each roll mode looks. |
| C7 | Ability check | Click each of the four ability names. | The card shows "<Ability> Check" and that ability's DC. |
| C8 | Attack | On the Gear tab, click the attack icon on a weapon until you get a hit and a miss. Attack with `SF-QA Weapon (Blank Damage)`. | A hit posts a damage card (weapon formula; a natural 20 shows "(formula) * 2"). A miss posts no damage. A blank damage field uses the tier default (0.2.6+), with no console error. |
| C9 | Hero Dice buttons | Press − until 0, then once more. Press + until 5, then once more. | At 0: warning "No Hero Dice remaining". At 5: warning "Already at maximum". Never below 0 or above 5. |
| C10 | NPC | Edit every NPC field. Run `game.storyform.rollSkill(game.actors.getName("SF-QA NPC"), "stealth")` in the console. | Fields save. The card shows a real DC (not `NaN`) and a real outcome (0.2.6+). |
| C11 | Item sheets | Open every item sheet type (weapon, armor, class, race, background, derp). Click the portrait on each, and any header buttons. | All open with no console errors. The portrait opens a file picker (0.2.6+; race: only with edit mode on, the wrench switch). On 0.2.5, only the race portrait works. There is no broken gear button (0.2.6+). |
| C12 | Combat (smoke) | Add the character and NPC to a combat, roll initiative, advance two rounds, set the character's HP to 3, then 0. | No console errors. (Side initiative and unconscious/dead are not automated yet, so just record what you see.) |
| C13 | Player client | Log in as the non-owner player. Open `SF-QA Character` and `SF-QA NPC`. | The player can edit and roll on the character. The NPC is read-only or hidden per permissions. No errors. |
| C14 | Persistence | Reload the browser (F5) and reopen everything you edited. | All data is intact, including biographies and once-per-turn entries. |

---

## Part 2 · 0.2.6 hotfix checks (H1–H11)

On **0.2.5** these show the bug (the baseline in Session A). On **0.2.6** the "Expected" column must pass (Session B).
Full step-by-step scripts per story: `tests/scripts/S0_STORY_TESTS.md`. H10 and H11 were added after Session A (stories found during testing), so they have no 0.2.5 baseline run.
Console rules (clear the input before each paste; re-paste the update counter after any reload) are at the top of that file.

| # | Story | Do this | Bug on 0.2.5 | Expected on 0.2.6 |
|---|---|---|---|---|
| H1 | S0-04 | In the console: `Handlebars.compile('{{concat "a" "b"}}')({})`. Open a character sheet. | Returns `"ab[object Object]"`. The console fills with `Storyform \|` lines. | Returns `"ab"`. No `Storyform \|` lines. The armor equip icon still shows on the Gear tab. |
| H2 | S0-05 | Open `SF-QA Weapon`. Change Tier, Damage and a property name, with the console open. Close and reopen. Repeat on `SF-QA Armor`. | Errors, double updates or lost edits (suspected). | Each change saves once, with no errors. All values persist. |
| H3 | S0-06 | Open `SF-QA Class` (2 once-per-round entries). Change its **Role** text (the box under the name) and click away. Close, reopen. Check `game.items.getName("SF-QA Class").system.oncePerRound` in the console. Repeat on `SF-QA Background` (1 entry): change **Roleplay Flavor** and click away. | The list is emptied, or a validation error appears (suspected). **Data loss.** | Both entries are still there. The console array matches the screen. The section reads "Once per Round". On class and background the list is always editable: each entry has name and description boxes and a trash button, and there's an **Add action** button. There's no edit-mode switch on these sheets. On a race the list appears only with edit mode on (see S0-06 #7). Entry `cost` values survive the save. |
| H4 | S0-07 | `game.storyform.rollSkill(game.actors.getName("SF-QA NPC"), "stealth")`, then `game.storyform.rollAbilityCheck(game.actors.getName("SF-QA NPC"), "str")`. | The card shows "DC NaN" and always Failure. | Stealth card **DC 12**, Strength check **DC 14**, and the outcome follows total > DC (R-01). |
| H5 | S0-08 | Create a new NPC. Open its sheet and roll a skill through the macro (dialog on). | 5/0 stored. The dialog offers "(5 available)". | 0/0. The dialog shows "(0 available)". A new character still shows 5/5 (R-08). |
| H6 | S0-09 | (a) **⏭ via UI.** Origins show only as read-only names in the header, so a same-actor drop can't be made by dragging. Run the console check instead: `(async () => { const actor = game.actors.getName("SF-QA Character"); const sheet = actor.sheet; const race = actor.itemTypes.race[0]; const originalSort = sheet._onSortItem; sheet._onSortItem = async () => []; await sheet._onDropItem(new DragEvent("drop"), race); sheet._onSortItem = originalSort; return actor.itemTypes.race.map(r => r.name); })()` — expect `["Elf"]`. On 0.2.5 Elf disappears. (b) Drag `Dwarf` from the sidebar, press **No**, then do it again and press **Yes**. | (a) Record "not reachable in UI" (not "No"). (b) Elf is deleted silently. | (a) The console check shows Elf kept. (b) The prompt says "Replace Elf with Dwarf?" with Yes/No buttons. No → no change. Yes → Dwarf present, Elf gone. Weapons and armor still drop normally. |
| H7 | S0-10 | On the NPC, class, background and derp sheets, look for the gear window control and click it. Click the portrait on all 8 sheet types (race in edit mode). Repeat the portrait click as the non-owner player. | "No handler for showConfig" error. The NPC and derp label reads "Race". Portrait clicks do nothing except on race. | No custom gear control (core's sheet-config control remains). Every portrait opens a file picker and saves the new image. As the player: nothing happens, no error. |
| H8 | S0-11 | Open the Biography of `SF-QA Character` and of `SF-QA NPC` (each has a link). Close and reopen each. Then look at the character's DR and Movement. | The biography area is blank after reopening. Typing in DR reverts on the next render. Movement looks editable but isn't. | The biography shows formatted text with a working link (owner and observer). Character DR and Movement are read-only numbers (not input boxes), each with a tooltip on hover saying where the value comes from. A character with **no race** shows **"—"** for Movement. NPC DR and Movement are still editable input boxes. Layout matches the baseline screenshots apart from Movement and DR showing as plain numbers. |
| H9 | S0-12 | Attack with `SF-QA Weapon (Blank Damage)` (melee T2) until a hit. Then open the **character's own copy** from the console (`game.actors.getName("SF-QA Character").items.getName("SF-QA Weapon (Blank Damage)").sheet.render(true)`; editing the sidebar item doesn't change the copy), set its Damage to `2d`, and attack from the Gear tab. Check the empty-Damage placeholder on `SF-QA Gun T5 (Blank Damage)`, and on the blank weapon after setting it to Tier 5. | A blank field throws on `new Roll("")`, so no damage card. | Blank → the damage card uses **1d6** (tier default). `2d` → a localized warning, no console error, no damage card. Placeholders: Tier 5 melee **1d12**, Tier 5 gun **2d8**. |
| H10 | S0-19 | Open the weapon, armor, class, background and derp sheets. Type in fields, check the header image, shrink the window and scroll. Look at the character's Gear tab. | Fields locked; the image renders full size and pushes fields out of the window. | Fields take input; header image about 64 px; content scrolls; Gear tab images and icons small (about 24 px). |
| H11 | S0-20 | Click a skill, an ability and a weapon attack, and press **Cancel** in each roll dialog (once with 2 Hero Dice typed). | Cancel still rolls and posts a card (X works). | No card, Hero Dice unchanged, for skill, ability and attack. |

---

## Results

Copy the blank block for each release. Use ✅ / ❌ (+ issue number) / ⏭. In the 0.2.5 column, 🐞 means the bug was seen (the baseline goal).

### 0.2.6 (released 2026-12-21)

**Release under test:** 0.2.6 (`dev` at `d6462e1`, S0-20 merged at `6a595cf` before block G) · **Foundry build:** 13.351 · **Tester:** PO · **Sources:** Session A results (baseline on 0.2.5, world `TEST`, restored from backup afterwards), Session B results (Pass 1: fresh world `storyform-qa-0.2.6`; Pass 2: `storyform-qa-upgrade`, a copy of the PO's real world), Session C results (zip install smoke test).

| Step | 0.2.5 result | 0.2.6 result | Foundry build | Date | Notes / issue |
|---|---|---|---|---|---|
| C1 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | World loads clean; new character 5/5, new NPC 0/0, Movement "—", DR 0 (Session B setup, C9). |
| C2 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | Brawling 20 → 15 updates the Strength counter (B4). |
| C3 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | Replace prompt with Yes/No; No and X change nothing; Yes → Dwarf (B9). Armor dropped without a prompt (B11). |
| C4 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | Weapon and armor: one update per change, values persist (E2, E3, E5). |
| C5 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | One armor: DR toggles 0 ↔ 2 with tooltip (B5). The two-armor case was not run. |
| C6 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | X, roll with 0 and with 2 Hero Dice OK (B2). **Cancel rolled anyway → S0-20 (S2)**, fixed `0995d16`, retested ✅ (G3). Roll modes not run. |
| C7 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | Ability checks, e.g. INT 13 vs DC 13 → Failure (R-01) (B3). |
| C8 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | Weapon formula damage card (B6); blank damage → 1d6 (B7). |
| C9 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | Warnings at 0 and 5, never outside 0–5 (B1). |
| C10 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | NPC fields persist; Stealth DC 12, Str DC 14, Stealth 15 → DC 15 (Block C). |
| C11 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | Every item sheet opens; portrait picker; no custom gear control (D8, D11, E4, E10, E11). |
| C12 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | Smoke only: initiative, 2 rounds, HP 3 → 0, no errors (G2). |
| C13 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | QA Player rolls and edits own character; NPC/weapon read-only; NPC bio visible; macro refused (Block F). |
| C14 | ⏭ not run | ✅ | 13.351 | 2026-12-19/20 | F5 reload: all edits persisted (G1). |
| H1 | 🐞 reproduced | ✅ | 13.351 | 2026-12-19 / 2026-12-19/20 | 0.2.5: `ab[object Object]` + `Storyform \|` logs. 0.2.6: `"ab"`, no logs (A1). |
| H2 | 🐞 reproduced | ✅ | 13.351 | 2026-12-19 / 2026-12-19/20 | 0.2.5: every change saved twice (2 changes → 4 updates). 0.2.6: `sfUpdates` 1, 2, 3, 4, 5 (E2). |
| H3 | 🐞 reproduced | ✅ | 13.351 | 2026-12-19 / 2026-12-19/20 | 0.2.5: class 2 → 0, background 1 → 0 (data loss). 0.2.6: class stays 2, background add/delete matches; cost 2 kept; types kept (D1–D10). |
| H4 | 🐞 reproduced | ✅ | 13.351 | 2026-12-19 / 2026-12-19/20 | 0.2.5: "DC NaN · Failure". 0.2.6: DC 12 / 14 / 15 (C2–C4). |
| H5 | 🐞 reproduced | ✅ | 13.351 | 2026-12-19 / 2026-12-19/20 | 0.2.5: `{value: 5, max: 0}`, "(5 available)". 0.2.6: `{0, 0}` (C1). Fix macro on a world copy: N = 1 fixed, second run 0, Boss 2/2 kept (Pass 2). |
| H6 | 🐞 (b) reproduced · (a) not reachable | ✅ | 13.351 | 2026-12-19 / 2026-12-19/20 | 0.2.5: Elf replaced with no prompt. 0.2.6: (a) console check `[["Dwarf"], 1]`; (b) Yes/No prompt; blocked create keeps the old race (B8–B10). |
| H7 | 🐞 reproduced | ✅ | 13.351 | 2026-12-19 / 2026-12-19/20 | 0.2.5: gear entry labelled "Race", did nothing (no error); portraits dead except race. 0.2.6: menus clean, pickers open on all sheets (C6, C7, D8, D11, E10, E11). |
| H8 | 🐞 partly (character bio rendered) | ✅ | 13.351 | 2026-12-19 / 2026-12-19/20 | 0.2.5: NPC bio missing, DR/Speed revert; character bio rendered fine on 13.351. 0.2.6: bios and links show, DR/Movement read-only with tooltips, NPC DR/Movement editable (B5, B12, C5, C8). |
| H9 | 🐞 reproduced | ✅ | 13.351 | 2026-12-19 / 2026-12-19/20 | 0.2.5: `TypeError … node is undefined`, no damage card. 0.2.6: blank → 1d6; `2d` on the actor's copy → warning, no card (B7, E6 rerun); 1d4 wins (E9). |
| H10 | — (found in Session A as S0-19) | ✅ | 13.351 | 2026-12-19/20 | Fields editable, 64 px images, scrolling, small Gear icons (B5, D2, E1). S3 left for Sprint 1: unlabeled Category, "— Tier", clipped left labels. |
| H11 | — (found in Session B as S0-20) | ✅ | 13.351 | 2026-12-19/20 | Cancel on skill, ability and attack → no card, Hero Dice unchanged (G3). |

**Outcome:** 25 / 25 pass on 0.2.6. 0 S1/S2 open. Session B found one S2 (S0-20) and fixed it in session. **Session C** install smoke test from the release zip: loads clean, new character 5/5, skill card OK, weapon saves, new NPC DC 20 with Hero Dice 0/0, concat `"ab"` ✅. Core steps C1–C14 were not run on 0.2.5 (the baseline covered the H-steps only).

### Blank block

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
| H10 | | | | | |
| H11 | | | | | |

**Severity for any ❌:** S1 blocker (data loss, world won't load, core roll wrong) · S2 major (feature broken, no workaround) · S3 minor (workaround exists) · S4 trivial. 0.2.6 ships with 0 S1 and 0 S2 open.
