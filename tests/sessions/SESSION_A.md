# Session A · Baseline on 0.2.5 (Mon 21 Dec, 60 min)

**Goal:** confirm on Foundry v13 build 351 that each hotfix bug really happens on 0.2.5, record five API facts the developers need, and take layout screenshots. **Nothing is fixed today.** You're proving the bugs exist.

**You need:** Foundry v13 build 351 · the system on the current `dev` branch (still 0.2.5 code) · two files from the team, copied into a script macro or pasted into the console:
- API probe: `tests/probe/s0-api-probe.js` (Lena, branch `fix/s0-core`, commit `4f6be8d` or later: it prints eight rows)
- Fixture macro: `tests/fixtures/s0-fixture.js` (Priya, branch `content/s0-fixtures`)

Keep the browser console (F12) open throughout. When a step says **"Record"**, write the answer in the results table at the bottom.

---

## 0 · Safety first (5 min)

1. In Foundry Setup, **back up your dev world** (world menu → Create Backup, or copy its folder in `Data/worlds`).
2. **Duplicate the world** and give the copy a name such as `storyform-qa-0.2.5`. Run everything below on the **copy**. Several steps destroy data on purpose.
3. Launch the copy. (The probe prints the build. Expect 351.)

## 1 · Fixtures and API probe (10 min)

4. Log in as GM. Create a script macro from `tests/fixtures/s0-fixture.js` and run it (leave `MODE="reset"`). The console table should list **11 documents** in the "SF-QA Fixtures" folders. **Record** the count.
5. Check that the blank-damage weapon really is blank (H9 depends on it): `game.items.getName("SF-QA Weapon (Blank Damage)").system.damage === ""`. Expect `true`. **Record** it.
6. Open **`SF-QA Weapon`** (one weapon or character sheet, **not** a race sheet) and leave it open. The probe reads it for row P3b.
7. Paste the probe (`tests/probe/s0-api-probe.js`) into the console and press Enter. It changes no data.
8. **Record** the **eight** rows of the printed console table (screenshot or copy them):
   - `P1_build`: Foundry build and system version (expect `13.351 / storyform 0.2.5`)
   - `P2_dropItem`: start of core `ActorSheetV2#_onDropItem`. Does it take `(event, item)` or `(event, data)`?
   - `P3_editImage`: `true` or `false`. Does core `DocumentSheetV2` already provide portrait editing?
   - `P3b_editImageOnSheets`: the same for `ActorSheetV2` / `ItemSheetV2`, plus the open sheet
   - `P4_concat`: expect `ab[object Object]` on 0.2.5 (the bug)
   - `P5_arrayCast`: how the weapon's property list cleans an index-keyed object (two items with both names = good)
   - `P6_processForm`: start of core `_processFormData` (its argument list)
   - `P7_objectCast`: how the class once-per-turn list cleans a plain object (`[]` or an error confirms the H3 data loss)

## 2 · Player login and screenshots (10 min)

9. Game Settings → Users: create a player named `QA Player` with a simple password. Give it **Owner** on `SF-QA Character`, and **Observer** on `SF-QA NPC` and on `SF-QA Weapon`.
10. Open each sheet at its default size as GM, **scroll so the named section is visible** (take two screenshots if needed), and save as `A-<name>.png`. Don't change anything yet. These are the layout baseline for S0-06, S0-10 and S0-11.
    1. `SF-QA Character`: **Details tab** (header visible) **and Biography tab** (`A-SF-QA Character-bio.png`)
    2. `SF-QA NPC`
    3. `SF-QA Weapon`
    4. `SF-QA Armor`
    5. `SF-QA Class`: including the once-per-turn and Description sections
    6. `Elf` (race): **Details tab, edit mode off**
    7. `SF-QA Background`: including the once-per-turn and Description sections
    8. `SF-QA Derp`

## 3 · Baseline H-steps (30 min)

Do them **in this order**. H3 comes first because it's the data-loss bug. H6 comes last because it deletes items. Full wording: `tests/REGRESSION.md` Part 2.
"**Reproduced?**" means: did you see the 0.2.5 symptom? Mark **Yes / No / Partly**, and note anything odd.

| Order | Step | Do this (short version) | 0.2.5 symptom to look for |
|---|---|---|---|
| 1 | **H3** | `game.items.getName("SF-QA Class").system.oncePerturn.length` → expect 2. Open `SF-QA Class`, change the **Role** text (box under the name) and click away, close, run the line again. Repeat on `SF-QA Background` (starts at 1): change **Roleplay Flavor** and click away. | The length drops to 0, or an error appears |
| 2 | H1 | `Handlebars.compile('{{concat "a" "b"}}')({})`. Open `SF-QA Character`. | `"ab[object Object]"`. The console fills with `Storyform \|` lines |
| 3 | H4 | `game.storyform.rollSkill(game.actors.getName("SF-QA NPC"), "stealth")` → Roll. Then `game.storyform.rollAbilityCheck(game.actors.getName("SF-QA NPC"), "str")`. | The cards show "DC NaN" and Failure |
| 4 | H5 | Run the Stealth line again and look at the dialog before rolling. Then `game.actors.getName("SF-QA NPC").system.attributes.herodice` | "(5 available)", `{value: 5, max: 0}` |
| 5 | H7 | On the NPC, class, background and derp sheets, click the gear control in the window header. Click the portrait on all 8 sheets. | "No handler" error; "Race" label on the NPC and derp; portrait clicks do nothing (except race in edit mode) |
| 6 | H8 | Open the Biography of `SF-QA Character` and of `SF-QA NPC` (both have text with a link). On the character header, type 5 in DR and click away. Type a new number in Speed, click away, then close and reopen the sheet. | The biography area is empty **before** you click the editor's pencil button (for the owner it's an editor). DR snaps back to 2. Speed is back to the race value after reopening (the typed number may stay visible until the sheet re-renders). |
| 7 | H9 | On `SF-QA Character`'s Gear tab, attack with `SF-QA Weapon (Blank Damage)` until you hit | A red error, no damage card |
| 8 | H2 | Paste the update counter from `tests/scripts/S0_STORY_TESTS.md`. On `SF-QA Weapon`, change Tier, Damage and a property name, then close and reopen. Repeat on `SF-QA Armor`. | Errors, more than one update per change, or values lost |
| 9 | H6 | (a) **Skip:** not reachable in the UI (origins are read-only names in the header). Record "not reachable", **not** "No". (b) Rerun the fixture macro (resets everything), then drag `Dwarf` from the sidebar onto `SF-QA Character`. | (a) — (b) Elf is deleted with no question asked. |

## 4 · Wrap-up (5 min)

11. Copy the console's red errors (if any) into the notes column.
12. Paste this file's results table (and the screenshots) into the S0-03 issue, or send it to the team. Also tick the 0.2.5 column in `tests/REGRESSION.md`.
13. Any H-step marked **No** is flagged: you decide whether that story is dropped or kept.

---

## Results

**Foundry build:** ______ · **Date:** ______ · **World:** copy of ______ · **Fixture count (expect 11):** ______

| Item | Result (paste or describe) | Reproduced? | Notes / console errors |
|---|---|---|---|
| P1_build | | — | |
| P2_dropItem | | — | |
| P3_editImage | | — | |
| P3b_editImageOnSheets | | — | |
| P4_concat | | — | |
| P5_arrayCast | | — | |
| P6_processForm | | — | |
| P7_objectCast | | — | |
| Blank-damage weapon `damage === ""` | | — | |
| H3 once-per-turn wiped (S0-06) | class: __ → __ · background: __ → __ | | |
| H1 concat / debug logs (S0-04) | | | |
| H4 NPC "DC NaN" (S0-07) | | | |
| H5 NPC Hero Dice 5/0 (S0-08) | | | |
| H7 gear control / portraits (S0-10) | | | |
| H8 biography blank / DR reverts (S0-11) | | | |
| H9 blank damage throws (S0-12) | | | |
| H2 weapon/armor save (S0-05) | updates per change: ___ | | |
| H6 origin drop deletes (S0-09) | (a) not reachable in UI (b) ___ | | |
| Screenshots taken (8 sheets, 10 images) | | — | |
| `QA Player` login works | | — | |
