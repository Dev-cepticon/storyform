# Stubbed-`game` harness (PO-session readiness, DoD 9)

The team has no live Foundry, so before every PO session the macros and console snippets the PO will run are executed here, in Node, against a small fake of the Foundry globals.

| File               | What it does                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fake-foundry.mjs` | A fresh fake world per run: `game` (actors, items, folders, scenes with tokens, settings, `collections.get`, `user.isGM`, `i18n`, `data`, recorded `game.storyform.*` calls), `ui.notifications`, `Hooks`, `foundry.utils` basics, `Item`/`Actor`/`Folder`/`Scene` classes, a DOM where every lookup finds nothing, and captured console output. Reading an API name the fake doesn't define throws. |
| `snippets.mjs`     | Finds snippets in a markdown script (fenced ```js blocks, and inline code that starts with a space) and checks the snippet rules.                                                                                                                                                                                                                                                                    |
| `check-script.mjs` | `node tests/harness/check-script.mjs <script.md>`: checks the rules and runs every console snippet on its own in a fresh fake world seeded by the real fixture macro.                                                                                                                                                                                                                                |

`tests/unit/po-scripts.test.mjs` runs the fixture macro, the NPC Hero Dice macro and every `tests/sessions/S<n>_SESSION_<m>.md` through the harness on each `npm test`.

**What a pass means:** no snippet-rule violations, and the script ran to the end against the fake with no `ReferenceError`/`TypeError` (Sprint 0's `documentClass.collection` bug fails here). **What it doesn't mean:** that the script does the right thing in Foundry. The fake has no data models, validation, rendering, database or permissions beyond `isGM`, and system API calls are only recorded. Steps that depend on real Foundry stay labelled **"first live run — PO"** in the session script, with a fallback.

**When a script needs an API the fake lacks**, add it to `fake-foundry.mjs` on purpose (keep it minimal and faithful to the v13 API) rather than loosening the strictness.

**Prettier and snippets:** Prettier reformats fenced code in markdown and drops a snippet's leading space. Put `<!-- prettier-ignore -->` on the line before a one-line console snippet. The session-script test catches it if you forget.
