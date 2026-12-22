# Test fixtures

| File                        | What it is                                                                                                                              | Used by                                        |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `s0-fixture.js`             | GM macro that builds the "SF-QA" documents in a live world for PO test sessions                                                         | Sessions A/B, `tests/REGRESSION.md`            |
| `world-0.2.5-scrubbed.json` | Synthetic 0.2.5 world sources in `game.data` shape (`items`, `actors` with embedded `items`, `scenes` with `tokens` and token `delta`s) | S1-06 migration tests (Node), later migrations |

## `world-0.2.5-scrubbed.json`

**Scrubbed by construction.** It isn't an export of a real world: every document was generated with the full v0.2.5 schema, synthetic ids (16 characters), synthetic user ids (`uQaGamemaster01`, `uQaPlayer000001`) and placeholder text. There is no personal data and no rules text (D-22). It is safe in the public repo.

**Edge cases it covers**

- Origin items with 2, 1, 0 and **no** `oncePerturn` key (`QA Class No Once Key`), and an entry with a `cost` of 2.
- Class, background and race embedded on a character (`QA Hero`) and a class embedded on an NPC (`QA Npc With Class`).
- An **unlinked NPC token** whose `delta` holds a background (1 entry) and a class (0 entries), plus the old 0.2.5 Hero Dice `{ value: 5, max: 0 }`. A second unlinked token's delta holds a class with 2 entries.
- A **linked** token with no delta, and an unlinked token with `delta: null` (both must be skipped).
- NPCs with the old 5/0 Hero Dice (`QA Grunt`, `QA Npc With Class`) and a Boss with 2/2 (`QA Boss`, must be kept).
- A character with an empty `personality` (`QA Hero No Origins`) and one with text (for the E20 traits migration).
- Weapons with a blank damage field (melee Tier 2 and gun Tier 5).

**Expected results for the `oncePerturn` → `oncePerRound` step (S1-06)**

| Where                 | Origin items with the legacy key                                                           | Entries moved  |
| --------------------- | ------------------------------------------------------------------------------------------ | -------------- |
| World items           | 5 (`QA Class` 2, `QA Class Empty Once` 0, `QA Background` 1, `QA Race` 1, `QA Race Two` 0) | 4              |
| Actor items           | 4 (`QA Hero`: race 1, class 2, background 1; `QA Npc With Class`: class 2)                 | 6              |
| Unlinked token deltas | 3 (`QA Grunt Unlinked`: background 1, class 0; `QA Caster Unlinked`: class 2)              | 3              |
| **Total**             | **12 updates**                                                                             | **13 entries** |

`QA Class No Once Key`, the weapons, armor and derp, the linked token and the token with no delta get no update. A second run plans nothing.

**Editing.** Edit the JSON by hand. Keep ids unique and 16 characters long, `_stats.systemVersion` at `0.2.5`, names starting with `QA `, and text as short placeholders. `tests/unit/fixtures.test.mjs` checks these rules and the counts above.
