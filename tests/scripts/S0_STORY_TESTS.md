# Sprint 0 story test scripts (S0-04 … S0-12)

One script per hotfix story, written before the code. Each script traces to the story's acceptance criteria (AC) in the sprint plan and to its H-step in `tests/REGRESSION.md`.

**How to use**
- The PO runs these in Session B. `tests/sessions/SESSION_B.md` orders them by sheet, so each sheet is opened once. Developers use them to self-check before asking for review.
- **Preconditions for every script:** Foundry v13 (build recorded), the system on the build under test, the fixture macro `tests/fixtures/s0-fixture.js` run once as GM (default reset mode, 11 documents listed), and the console (F12) open.
- **Console check on every script:** no new red errors, and no `Storyform |` log lines (debug is off from S0-04).
- Rows marked **[team]** are code checks the reviewer runs in the repo. They need no PO time.

**Console rules (they matter: Session B lost three steps to them)**
- **Before every paste:** click the console input, press **Ctrl+A**, then **Delete**. That stops old text or error output from being pasted in with the code.
- **Paste one snippet at a time.** Every console line in these scripts names its documents directly (`game.actors.getName(...)`, `game.items.getName(...)`), so none of them depends on an earlier paste or survives a reload.
- **The only stateful snippet is the update counter below.** It is lost on **any F5, world relaunch or page reload**, so re-paste it after each one. Check it's there with `typeof sfUpdates` (expect `"number"`). Re-pasting without a reload is safe: it removes the old hook first, so nothing counts twice.

```js
// Count item updates, so "one update per change" can be checked (S0-05, S0-06).
if (globalThis.sfUpdateHook) Hooks.off("updateItem", globalThis.sfUpdateHook);
globalThis.sfUpdates = 0;
globalThis.sfUpdateHook = Hooks.on("updateItem", (item, changes) => { globalThis.sfUpdates++; console.info("SF-QA update", globalThis.sfUpdates, item.name, foundry.utils.flattenObject(changes)); });
```

**Edit the actor's copy, not the sidebar item, before attacking.** Items on a character are separate copies. Editing `SF-QA Weapon (Blank Damage)` in the Items sidebar does not change the one in `SF-QA Character`'s Gear tab. Open the character's copy with:
`game.actors.getName("SF-QA Character").items.getName("SF-QA Weapon (Blank Damage)").sheet.render(true)`

---

## S0-04 · Helper overrides removed, debug off (H1)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | Console: `Handlebars.compile('{{concat "a" "b"}}')({})` (calling the helper directly gives a false result, because core treats its last argument as the options hash) | `"ab"` (0.2.5 gave `"ab[object Object]"`) | concat returns "ab" |
| 2 | Reload. Open `SF-QA Character` and switch through all three tabs. | No `Storyform \|` lines in the console | DEBUG = false |
| 3 | Gear tab: look at the `SF-QA Armor` row, then unequip and re-equip it | The shield icon shows and toggles | core `eq` swap works |
| 4 | Open `SF-QA Weapon`; open `Elf` → **Details** tab with edit mode **off** | The tier dropdown lists 1–5 (`numRange`), and Elf shows "Size: Medium" (or its size) capitalised (`capitalize`) | kept helpers still work |
| 5 | **[team]** `grep -rnE "\b(equals\|concat\|contains\|isGreater\|ifOr\|doLog\|toBoolean\|notEmpty\|times)\b" templates` | No matches | removed helpers unused |

## S0-05 · Weapon and armor sheets save once (H2)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | Paste the update-counter snippet. Open `SF-QA Weapon`. | — | — |
| 2 | Change Tier, then Category, then Damage, then a property name, then a property description. Read `sfUpdates` after each. | It goes up by exactly **1** per change. No red errors. | one update per change |
| 3 | Add a property, rename it, delete a different one. Close and reopen. | The list on screen matches what you did. All earlier edits persist. | arrays save |
| 4 | Repeat steps 2–3 on `SF-QA Armor` (Tier, DR, properties) | Same | armor |
| 5 | Note the `type` values first: `game.items.getName("SF-QA Background").system.skillModifiers.map(m => m.type)`. On `SF-QA Background`, change a skill modifier's value, then run the line again. | The new value is saved, and each entry keeps its type (Primary/Related as shown; the `type` values are unchanged) | `type` survives (background) |
| 5b | On `SF-QA Class` (melee `base`; athletics and perception `related`), change the **Role** text and click away, then change the melee modifier value. Then: `game.items.getName("SF-QA Class").system.skillModifiers.map(m => m.skill + ":" + m.type)` | `melee:base`, `athletics:related`, `perception:related`. **`related` stays `related`** (hotfix: the class sheet now keeps `type`). | `type` survives (class) |
| 6 | On `SF-QA Derp`, tick **"Grants Situational Bonus"**; the **Bonus Condition** box appears; edit it. Reopen. | Saved, no errors | derp unaffected |
| 7 | **[team]** No `_processFormData` remains in the weapon, armor, class and derp sheets, or a sync one calls `super` and returns its data | — | overrides deleted |

## S0-06 · Once-per-turn list survives edits (H3) · S1

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | `game.items.getName("SF-QA Class").system.oncePerturn.length` | `2` | precondition |
| 2 | Open `SF-QA Class` | The section label reads **"Once per Round"**. Both entries show as editable boxes (name + description) with a trash button each, and an **Add action** button below. No edit-mode switch is needed. | label key (D9) |
| 3 | Edit the class name, then the Role text, clicking away after each. Close, reopen, run step 1 again. | Still `2`, same names and descriptions | entries survive |
| 4 | Rename entry 1 on the sheet. Reopen. | The new name is saved. Entry 2 is unchanged. | edits save |
| 4b | Set a cost of 2 on entry 1 from the console: `(async () => { const item = game.items.getName("SF-QA Class"); const entries = item.system.toObject().oncePerturn; entries[0].cost = 2; await item.update({"system.oncePerturn": entries}); return item.system.oncePerturn.map(e => e.cost); })()` Then change the Role text on the sheet, click away, and run `game.items.getName("SF-QA Class").system.oncePerturn.map(e => e.cost)` | Entry 1 cost is still **2** after editing another field (hotfix: the sheet now keeps `cost`) | `cost` survives |
| 5 | Open `SF-QA Background` (1 entry). Add 2 entries, fill them in, delete the first one. Compare with `game.items.getName("SF-QA Background").system.oncePerturn` | The console array matches the screen exactly (2 entries) | add/edit/delete |
| 6 | Tab to the Add and Delete controls with the keyboard and press Enter | They work. Add reads "Add action". Each trash button announces "Delete action" (screen reader) and shows it as a tooltip on hover. | `<button>` + aria-label (D11) |
| 7 | Open `Elf`. Turn edit mode **on** (wrench switch, top-left of the header), click the **cog** (top-right), tick **"Once-Per-Turn Action"** in the drawer, then open the **Details** tab. Add an action, type a name, then turn edit mode **off**. | With edit mode on: a "Once per Round" section with boxes, trash buttons and **Add action**. With edit mode off: the same entries as read-only cards (or "None"). The race now also reads "Once per Round" (shared label, D9). *Note: the drawer toggle itself still reads "Once-Per-Turn Action" (existing key, not renamed under D13). Not a failure.* | race unchanged apart from the label |
| 8 | **[team]** The field key is still `oncePerturn` in `shared-schema.mjs`. `STORYFORM.RaceOncePerturn` still exists in `lang/en.json`. | — | no rename (D-02, D13) |

## S0-07 · NPC rolls use real DCs (H4)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | `game.storyform.rollSkill(game.actors.getName("SF-QA NPC"), "stealth")`, then Roll with 0 Hero Dice | The card shows **DC 12**. Success only if the total is **13 or more** (R-01). Roll until you've seen both outcomes, or at least check one card's total against the DC. | DC 12, total > DC |
| 2 | `game.storyform.rollAbilityCheck(game.actors.getName("SF-QA NPC"), "str")` | The card shows "Strength Check" and **DC 14** | ability DC |
| 3 | On the NPC sheet, change Stealth to 15 and roll again | The card shows **DC 15** | live value |
| 4 | Roll Melee on `SF-QA Character` | Unchanged: the card's DC equals the Melee DC shown on the sheet (stored 8, plus any origin modifiers) | character unchanged (C6) |
| 5 | **[team]** `git diff v0.2.5 -- module/data` shows no NPC schema field changes, only `prepareDerivedData` | — | no schema change |

## S0-08 · NPC Hero Dice default 0, plus the fix macro (H5)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | `game.actors.getName("SF-QA NPC").system.attributes.herodice` (created on this build by the fixture) | `{value: 0, max: 0}` | new NPC 0/0 |
| 2 | `game.storyform.rollSkill(game.actors.getName("SF-QA NPC"), "stealth")` | The dialog says **"(0 available)"**. Cancel. | dialog 0 |
| 3 | Create a brand-new character | The sheet shows Hero Dice **5 / 5** (R-08) | PC 5/5 |
| 4 | **On the copy of your 0.2.5 world** (now running 0.2.6), first give one NPC a Boss pool: max 2, value 2 | — | Boss setup |
| 5 | Before the macro, count what it should fix (paste below) | Write down the total N | manual count |
| 6 | Paste `tools/macros/fix-npc-herodice-0.2.6.js` into a GM script macro and run it | It reports **N** changed | count matches |
| 7 | Run it **again** | It reports **0**. No errors. | safe twice |
| 8 | Check the Boss NPC, then re-run the counting snippet | Boss still **2 / 2**. The count is now 0. | Boss kept (R-08) |
| 9 | As the non-owner player, paste the macro into the console and run it (players may lack the script-macro permission) | It refuses (GM only) and changes nothing | GM only |

```js
// Step 5: NPCs (world actors and unlinked tokens) whose Hero Dice value exceeds their max.
const isOverCap = actor => actor?.type === "npc" && actor.system.attributes.herodice.value > actor.system.attributes.herodice.max;
const worldCount = game.actors.filter(isOverCap).length;
const tokenCount = game.scenes.contents.flatMap(scene => scene.tokens.contents).filter(token => !token.actorLink && isOverCap(token.actor)).length;
console.info("SF-QA expected fixes", { worldCount, tokenCount, total: worldCount + tokenCount });
```

## S0-09 · Safe origin drop (H6)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | **⏭ via UI.** Origins show only as read-only names in the header, so a same-actor drop can't be made by dragging. Console check: `(async () => { const actor = game.actors.getName("SF-QA Character"); const sheet = actor.sheet; const race = actor.itemTypes.race[0]; const originalSort = sheet._onSortItem; sheet._onSortItem = async () => []; await sheet._onDropItem(new DragEvent("drop"), race); sheet._onSortItem = originalSort; return actor.itemTypes.race.map(r => r.name); })()` — expect `["Elf"]`. On 0.2.5 Elf disappears. | Elf is still there. No prompt. | same actor → no deletion |
| 2 | Drag **Dwarf** from the Items sidebar onto the sheet | A prompt reads "Replace Elf with Dwarf?" with **Yes** / **No** buttons | confirm prompt |
| 3 | Press **No**. Do it once more and close the prompt with the window X. | Nothing changes. Elf remains. | cancel |
| 4 | Drag Dwarf again and press **Yes** | Dwarf is in the header. Movement shows 2. `game.actors.getName("SF-QA Character").itemTypes.race.length === 1` | create, then delete |
| 5 | Simulate a failed creation: `globalThis.sfBlock = Hooks.on("preCreateItem", () => false);` Drag Elf and press **Yes**. Then, without reloading, `Hooks.off("preCreateItem", globalThis.sfBlock);` | **Dwarf is still there.** The old origin is kept when the new one isn't created. | failure keeps old |
| 6 | Repeat steps 2 and 4 with a copy of `SF-QA Class` (duplicate it in the sidebar first) | Same prompt and behaviour | other origin types |
| 7 | Drag `SF-QA Armor` and `SF-QA Weapon` from the sidebar | Added with no prompt | weapons/armor unaffected |
| 8 | **Exploratory.** Create an Items folder `SF-QA Drop Folder`, duplicate `Dwarf` (or `Elf`) into it, and drag the **folder** onto `SF-QA Character` | Record what happens: does the replace prompt appear? How many races does the character have afterwards (`game.actors.getName("SF-QA Character").itemTypes.race.map(r => r.name)`)? Any outcome is recorded, not failed. Two races, or a silent replacement, gets a new issue. | exploratory (folder drop) |

Note: re-dropping the same race asks "Replace Elf with Elf?". That is a known nit, not a failure.

## S0-10 · Header controls and portrait editing (H7)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | Open `SF-QA NPC`, `SF-QA Class`, `SF-QA Background`, `SF-QA Derp`. Open each window's header menu. | No custom gear control, no "Race" label. Core's sheet-config control is still there. | showConfig removed |
| 2 | As GM, click the portrait on each of the 8 sheet types: `SF-QA Character`, `SF-QA NPC`, `SF-QA Weapon`, `SF-QA Armor`, `SF-QA Class`, `Elf` (edit mode on), `SF-QA Background`, `SF-QA Derp`. Pick a different image. | A file picker opens every time. The new image saves and shows after reopening. | all 8 sheets |
| 3 | On `Elf` with edit mode **off**, click the portrait | Nothing happens (unchanged) | race unchanged |
| 4 | As the non-owner player, with Observer permission on `SF-QA NPC` and `SF-QA Weapon`, click their portraits | Nothing happens. No console error. | non-owner |
| 5 | Hover or inspect each portrait | It has alt text (the document name) | alt (D11) |
| 6 | **[team]** The deprecated global `FilePicker` is gone (core `editImage` or `foundry.applications.apps.FilePicker.implementation`, per the probe result) | — | B15 |

## S0-11 · Biographies, read-only DR and Movement, HTML fixes (H8)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | `SF-QA Character` → Biography tab. Close and reopen the sheet. | The fixture text and its link show. Clicking the link opens the linked document. | character enrichment |
| 2 | Same on `SF-QA NPC` | Same | NPC enrichment |
| 3 | Click the editor's **edit (pencil) button**, make one word bold, click the editor's **Save** button, close and reopen the sheet | The edit persists and shows formatted | edit round-trip |
| 4 | As the player with Observer permission on the NPC, view both biographies | The text shows (secret blocks hidden) | viewer |
| 5 | Character header: try to click into DR and Movement | Labelled plain text, not input boxes | read-only |
| 6 | Unequip `SF-QA Armor` → DR 0. Re-equip → DR 2. Swap Elf for Dwarf → Movement 2. | The numbers follow each change | still derived |
| 6b | Create a brand-new character (no race). Look at the header, and hover Movement and DR. | Movement shows **"—"**, DR shows **0**. Tooltips: Movement "Set by the character's race…", DR "From the one equipped armor…". | no-race display, hints |
| 7 | `SF-QA NPC`: edit DR and Movement, reopen | Saved. They are still input boxes on NPCs. | NPC editable |
| 8 | Compare the character, NPC, class, background and derp sheets with the Session A screenshots | Same layout, **except these intended changes:** character header Movement and DR show as plain numbers, not input boxes (S0-11); class and background show the "Once per Round" section as a list of cards with an **Add action** button (S0-06). Nothing else shifted or cut off. | no layout regression |
| 9 | **[team]** `<div` / `</div>` counts match in every changed template. No stray `"` after `collaborative="false"`. | — | tag balance |

## S0-12 · Blank or invalid weapon damage (H9)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | Open the **character's copy** of `SF-QA Weapon (Blank Damage)` (melee, Tier 2): `game.actors.getName("SF-QA Character").items.getName("SF-QA Weapon (Blank Damage)").sheet.render(true)` | The empty Damage placeholder shows **1d6** | default shown |
| 2 | On `SF-QA Character`'s Gear tab, attack with it until you hit | The damage card uses **1d6**. No error. | blank → tier default |
| 3 | In that **same copy** (not the sidebar item), set Damage to `2d`, then attack from the Gear tab until you hit | A localized warning appears. No damage card. No red console error. (If build 351 accepts `2d`, use `1d6+` and note it.) | invalid → warning |
| 4 | Clear Damage again and set Tier 5 | Placeholder **1d12** | D8 melee table |
| 5 | Open `SF-QA Gun T5 (Blank Damage)`. Then set it to Tier 1, then Tier 4. | **2d8**, then **1d8**, then **1d12+1d2** | D8 gun table |
| 6 | In the character's copy (Tier 5), type `1d4` into Damage and attack from the Gear tab until you hit | The card uses **1d4** (a manual value wins) | manual wins |
| 7 | **[team]** In `_onToggleEquip`, the log line comes after the `if (!item)` guard | — | B9 |

## S0-19 · Legacy item sheets usable (found in Session A)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | Open `SF-QA Weapon`, `SF-QA Armor`, `SF-QA Class`, `SF-QA Background` and `SF-QA Derp`. Click into a text box, a number box and a dropdown on each. | Every field takes input and saves | fields unlocked |
| 2 | Look at the header image on each of those sheets | About 64 px, beside the name fields, not full size | 64 px image |
| 3 | Shrink the window height, then scroll | The content scrolls to the bottom field. Nothing is cut off. | scrolling |
| 4 | `SF-QA Character` → Gear tab | Row images and icons are small (about 24 px), on one line with the name | Gear icons small |

Known S3 issues (not failures, logged for Sprint 1): the weapon Category dropdown has no visible label, and the Tier label shows "— Tier"; labels at the left edge are clipped on the weapon and derp sheets.

## S0-20 · Cancel in the roll dialog doesn't roll (found in Session B)

| # | Step | Expected | AC |
|---|---|---|---|
| 1 | Note the Hero Dice on `SF-QA Character`. Click a skill and press **Cancel**. | No chat card. Hero Dice unchanged. | skill cancel |
| 2 | Click an ability name and press **Cancel** | No chat card. Hero Dice unchanged. | ability cancel |
| 3 | Gear tab: click a weapon's attack icon and press **Cancel** | No attack or damage card. Hero Dice unchanged. | attack cancel |
| 4 | Repeat step 1 closing with the window **X**, and once with **Escape** | No card | other dismissals |
| 5 | Click a skill, type 2 Hero Dice, press **Cancel** | No card. Hero Dice **not** reduced. | no spend on cancel |
