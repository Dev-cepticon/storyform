# Session A · Baseline on 0.2.5 (Mon 21 Dec, 60 min)

**Goal:** confirm on Foundry v13 build 351 that each hotfix bug really happens on 0.2.5, record five API facts the developers need, and take layout screenshots. **Nothing is fixed today.** You're proving the bugs exist.

**You need:** Foundry v13 build 351 · the system on the current `dev` branch (still 0.2.5 code) · two files from the team, copied into a script macro or pasted into the console:
- API probe: `tests/probe/s0-api-probe.js` (Lena, branch `fix/s0-core`)
- Fixture macro: `tests/fixtures/s0-fixture.js` (Priya, branch `content/s0-fixtures`)

Keep the browser console (F12) open throughout. When a step says **"Record"**, write the answer in the results table at the bottom.

---

## 0 · Safety first (5 min)

1. In Foundry Setup, **back up your dev world** (world menu → Create Backup, or copy its folder in `Data/worlds`).
2. **Duplicate the world** and give the copy a name such as `storyform-qa-0.2.5`. Run everything below on the **copy**. Several steps destroy data on purpose.
3. Launch the copy. Record the Foundry build from Setup → bottom-left version label (expected `13.351`).

## 1 · API probe (5 min)

4. Log in as GM. Paste the probe into the console and press Enter.
5. **Record** the five printed lines (copy-paste the console output into the table):
   - P1 Does `DocumentSheetV2.DEFAULT_OPTIONS.actions` contain `editImage`?
   - P2 The `ActorSheetV2.prototype._onDropItem` signature (length and first line)
   - P3 `Handlebars.helpers.concat("a","b")` output
   - P4 ArrayField casting of `{0:{…},1:{…}}` and of `{name:"x"}`
   - P5 The `_processFormData` signature

## 2 · Fixtures, player login, screenshots (15 min)

6. Create a script macro from `tests/fixtures/s0-fixture.js` and run it as GM (leave `MODE="reset"`). The console table should list **11 documents** in the "SF-QA Fixtures" folders. **Record** the count.
7. Game Settings → Users: create a player named `QA Player` with a simple password. Give it **Owner** on `SF-QA Character` and **Observer** on `SF-QA NPC`.
8. Open each of these sheets and take a **screenshot** of each before touching anything (save as `A-<name>.png`). These are the layout baseline for S0-10 and S0-11.
   1. `SF-QA Character` (Details tab)
   2. `SF-QA NPC`
   3. `SF-QA Weapon`
   4. `SF-QA Armor`
   5. `SF-QA Class`
   6. `Elf` (race)
   7. `SF-QA Background`
   8. `SF-QA Derp`

## 3 · Baseline H-steps (30 min)

Do them **in this order**. H3 comes first because it's the data-loss bug. H6 comes last because it deletes items. Full wording: `tests/REGRESSION.md` Part 2.
"**Reproduced?**" means: did you see the 0.2.5 symptom? Mark **Yes / No / Partly**, and note anything odd.

| Order | Step | Do this (short version) | 0.2.5 symptom to look for |
|---|---|---|---|
| 1 | **H3** | `game.items.getName("SF-QA Class").system.oncePerturn.length` → expect 2. Open `SF-QA Class`, edit the description, close, run the line again. Repeat on `SF-QA Background` (starts at 1). | The length drops to 0, or an error appears |
| 2 | H1 | `Handlebars.helpers.concat("a","b")`. Open `SF-QA Character`. | `"ab[object Object]"`. The console fills with `Storyform |` lines |
| 3 | H4 | `game.storyform.rollSkill(game.actors.getName("SF-QA NPC"), "stealth")` → Roll. Then `game.storyform.rollAbilityCheck(game.actors.getName("SF-QA NPC"), "str")`. | The cards show "DC NaN" and Failure |
| 4 | H5 | Run the Stealth line again and look at the dialog before rolling. Then `game.actors.getName("SF-QA NPC").system.attributes.herodice` | "(5 available)", `{value: 5, max: 0}` |
| 5 | H7 | On the NPC, class, background and derp sheets, click the gear control in the window header. Click the portrait on all 8 sheets. | "No handler" error; "Race" label on the NPC and derp; portrait clicks do nothing (except race in edit mode) |
| 6 | H8 | Open the Biography of `SF-QA Character` and of `SF-QA NPC` (both have text with a link). On the character header, type 5 in DR and click away. Try to change Speed. | The biography area is blank. DR snaps back to 2. Speed doesn't save. |
| 7 | H9 | On `SF-QA Character`'s Gear tab, attack with `SF-QA Weapon (Blank Damage)` until you hit | A red error, no damage card |
| 8 | H2 | Paste the update counter from `tests/scripts/S0_STORY_TESTS.md`. On `SF-QA Weapon`, change Tier, Damage and a property name, then close and reopen. Repeat on `SF-QA Armor`. | Errors, more than one update per change, or values lost |
| 9 | H6 | (a) On `SF-QA Character`, drag Elf within its own sheet. (b) Rerun the fixture macro (resets everything), then drag `Dwarf` from the sidebar onto `SF-QA Character`. | (a) Elf disappears. (b) Elf is deleted with no question asked. |

## 4 · Wrap-up (5 min)

9. Copy the console's red errors (if any) into the notes column.
10. Paste this file's results table (and the screenshots) into the S0-03 issue, or send it to the team. Also tick the 0.2.5 column in `tests/REGRESSION.md`.
11. Any H-step marked **No** is flagged: you decide whether that story is dropped or kept.

---

## Results

**Foundry build:** ______ · **Date:** ______ · **World:** copy of ______ · **Fixture count (expect 11):** ______

| Item | Result (paste or describe) | Reproduced? | Notes / console errors |
|---|---|---|---|
| P1 `editImage` in core actions | | — | |
| P2 `_onDropItem` signature | | — | |
| P3 `concat("a","b")` | | — | |
| P4 ArrayField casting | | — | |
| P5 `_processFormData` signature | | — | |
| H3 once-per-turn wiped (S0-06) | class: __ → __ · background: __ → __ | | |
| H1 concat / debug logs (S0-04) | | | |
| H4 NPC "DC NaN" (S0-07) | | | |
| H5 NPC Hero Dice 5/0 (S0-08) | | | |
| H7 gear control / portraits (S0-10) | | | |
| H8 biography blank / DR reverts (S0-11) | | | |
| H9 blank damage throws (S0-12) | | | |
| H2 weapon/armor save (S0-05) | updates per change: ___ | | |
| H6 origin drop deletes (S0-09) | (a) ___ (b) ___ | | |
| Screenshots taken (8) | | — | |
| `QA Player` login works | | — | |
