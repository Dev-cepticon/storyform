# Storyform Best Practices

The shared rulebook for how we build Storyform. Everyone on the team, human or AI, follows it, and code review checks against it.

- **Applies to:** everything in this repository: JavaScript, templates, styles, content data, docs and git history.
- **Precedence:** a recorded decision in the dev plan or an owner ruling beats this guide. If something here conflicts with Foundry VTT's own documented API, Foundry wins and we fix this guide.
- **Changing this guide:** open an issue or propose the edit in a commit of its own, explaining why. The owner approves changes.

**Contents**

1. Principles
2. Naming
3. Documentation: what "well documented" means
4. Code structure and style
5. Foundry VTT v13 practices
6. Data, schema and migrations
7. Templates, styles, accessibility and localization
8. Rules fidelity
9. Content data
10. Testing
11. Git and commits
12. Security, privacy and licensing
13. Performance
14. Code review checklist
15. Definition of Done

---

## 1. Principles

1. **Readable over clever.** Code is read far more often than it is written. A newcomer should understand any function in under a minute.
2. **One source of truth.** Every rule number, list of keys and formula lives in exactly one place. Everything else references it.
3. **Storytelling first.** Automate bookkeeping (math, timers, counters). Leave judgment calls to the GM.
4. **Small, safe steps.** Small functions, small commits, small releases. Never mix a refactor with a behavior change in one commit.
5. **Leave it better.** When you touch a file, fix what you trip over nearby: a misleading name, a missing doc comment, a hard-coded string. Keep those fixes in a separate commit.
6. **No surprises.** No silent data changes, no swallowed errors, no hidden global side effects.

## 2. Naming

Names are the most important documentation we write. A good name makes a comment unnecessary.

### Conventions

| Thing | Style | Examples |
|---|---|---|
| Variables, functions, methods | `camelCase` | `skillDC`, `applyDamage()` |
| Classes | `PascalCase` | `StoryformActor`, `WeaponData` |
| True constants (module-level, never change) | `UPPER_SNAKE_CASE` | `MAX_HERO_DICE`, `SYSTEM_ID` |
| Files | `kebab-case.mjs` / `.hbs` / `.less` | `item-weapon-sheet.mjs`, `actor-npc.hbs` |
| Private or internal methods | leading `_` (Foundry convention) | `_prepareSkills()`, `_onRollSkill()` |
| Event and action handlers | `_on` + verb + noun | `_onDeleteItem`, `_onToggleEditMode` |
| `data-action` values | verb + noun, `camelCase` | `rollSkill`, `deleteItem`, `boostRoll` |
| Booleans | `is`/`has`/`can`/`should` prefix | `isEquipped`, `hasHeroDice`, `canSpend` |
| Collections | plural nouns | `skills`, `equippedArmor`, `statusEffects` |
| Schema fields | `camelCase`, nouns | `system.heroDice.value`, `system.dr.appliesTo` |
| CSS classes | `sf-` prefix, kebab-case, block/element style | `sf-sheet`, `sf-skill-row`, `sf-skill-row__dc` |
| CSS custom properties | `--sf-` prefix | `--sf-color-text`, `--sf-space-2` |
| i18n keys | `STORYFORM.<Area>.<Name>` | `STORYFORM.Skill.Brawling`, `STORYFORM.Roll.Boost` |

### Rules for good names

- **Say what it is, not how it's stored.** Write `remainingSkillPoints`, not `rsp`, `tmp` or `data2`.
- **No abbreviations** except universally known ones: `id`, `dc`, `hp`, `dr`, `html`, `url`, plus the game's own terms (DC, HP, DR). Write `damage`, not `dmg`. Write `ability`, not `abl`.
- **Include units or kind when it's ambiguous:** `speedSquares`, `durationRounds`, `damageFormula` (a string such as `"2d6"`) vs `damageTotal` (a number).
- **Functions are verbs, values are nouns:** `calculateSkillPoints()` returns `skillPoints`.
- **Use the game's official vocabulary** from the style guide and ruling R-35: Speed (not Movement), Ability DC (not Attribute DC), Hero Dice Ability, Race, Origin, Derp, GM (never DM).
- **Booleans read as a yes/no question:** `if (isUnconscious)`, never `if (unconscious === 1)`.
- **Avoid negated names:** `isVisible`, not `isNotHidden`.
- **Loop variables:** `i` and `j` are fine for a short numeric loop. Otherwise name the item: `for (const skill of skills)`.

```js
// ✗ Unclear
const t = a.system.s[k].v - m;
if (!nh) doIt(x);

// ✓ Clear
const finalDC = actor.system.skills[skillKey].value - modifier;
if (hasHeroDice) spendHeroDice(actor, count);
```

## 3. Documentation: what "well documented" means

Code is well documented when **someone who has never seen the file can use it, change it safely, and know why it works that way, without asking anyone.** In practice that means all eight of the following:

1. **Every file starts with a header comment** of 1–3 lines saying what the file is for and what it is not for.
   ```js
   /**
    * Pure rules math for checks and damage. No Foundry globals; unit-tested in tests/unit/.
    */
   ```
2. **Every exported function, class and public method has a JSDoc block** with a one-line summary, `@param` with types and meaning, `@returns`, and `@throws` if it can throw. Add `@example` when usage isn't obvious.
   ```js
   /**
    * Resolve a d20 check against a DC (ruling R-01: the total must exceed the DC).
    * @param {number} natural   The natural d20 result (1–20).
    * @param {number} total     The total after Hero Dice are added.
    * @param {number} dc        The final DC after all Difficulty modifiers.
    * @param {object} [options]
    * @param {boolean} [options.meetsDC=false]  Optional rule: total ≥ DC succeeds.
    * @returns {"critical"|"success"|"failure"}
    */
   export function resolveOutcome(natural, total, dc, { meetsDC = false } = {}) { … }
   ```
3. **Comments explain *why*, not *what*.** The code already says what. Explain intent, trade-offs and non-obvious constraints.
   ```js
   // ✗ Add 1 to count
   count += 1;
   // ✓ Session-start award is capped; extra dice are lost, not banked (R-08).
   heroDice.value = Math.min(heroDice.value + 1, heroDice.max);
   ```
4. **Rule logic cites its source.** Any code that implements a game rule references the ruling and/or rules section, e.g. `// R-12: Difficulty stacks, capped at +5.`, so a rules change can be traced to every place it affects.
5. **Schema fields are commented** with their meaning, allowed values and units. Each field also has a localized `label`.
6. **Workarounds and Foundry quirks are labeled** with a reason and, where possible, a link or version: `// Foundry v13 build 351: ArrayField casts index-keyed objects; no manual re-indexing needed.`
7. **TODOs are tracked.** Use the format `// TODO(#123): short description`, tied to a GitHub issue. Never leave a bare TODO.
8. **User-facing docs move with the code.** If behavior changes, the same change updates the README, the CHANGELOG, and any affected journal or help text.

**Not** documentation: commented-out code (delete it; git remembers), comments restating the code, and stale comments. A wrong comment is worse than none, so fix or remove it when you change the code.

## 4. Code structure and style

- **Formatting is automatic.** Prettier formats and ESLint lints (set up in the plan's tooling step, E02). Don't hand-format or argue about style the tools decide. Until then: 2-space indentation, semicolons, double quotes, trailing commas in multi-line literals.
- **Modern JavaScript:** ES modules (`import`/`export`), `const` by default, `let` only when reassigned, never `var`. Use `async`/`await` rather than raw promise chains.
- **Small functions with one job.** If you need "and" to describe a function, split it. Aim for under ~40 lines.
- **Shallow nesting.** Return early instead of piling up `if`/`else` levels.
  ```js
  // ✓
  if (!actor.isOwner) return;
  if (!item) return ui.notifications.warn(game.i18n.localize("STORYFORM.Warn.ItemMissing"));
  ```
- **No magic numbers or strings.** Rule values (starting skill DC 20, floor 8/5, Hero Dice cap 5, Difficulty cap +5, attack step +2) live in `CONFIG.STORYFORM.rules` or `module/constants.mjs`, never inline.
- **Pure rules math in `module/rules/`**, with no Foundry globals, so it can be unit-tested in Node. Sheets, rolls and data models call into it.
- **Don't repeat yourself, but don't over-abstract.** Extract shared code the second time you need it. Don't build frameworks for one caller.
- **Errors:**
  - Problems the user can fix get a localized `ui.notifications.warn()` or `ui.notifications.error()`.
  - Programmer errors `throw` with a clear message.
  - Never swallow an error with an empty `catch`. If you catch it, handle it or rethrow it.
- **Logging:** use the shared logger (`log()` in `module/utility/utility.mjs`), never bare `console.log`. Debug logging is **off** in releases and controlled by a setting. Never log in hot paths such as `prepareData`.
- **No global side effects.** Don't override Foundry core functions, Handlebars helpers or other modules' behavior. If you need a helper, register it under a `storyform` prefix (`storyform-concat`).
- **Imports at the top, sorted:** Foundry/external first, then project modules. No circular imports.

## 5. Foundry VTT v13 practices

We target **Foundry v13** (tested on build 351) using its current APIs only.

- **Data models:** each Actor and Item type has a `TypeDataModel`.
  - `defineSchema()` describes stored data.
  - `prepareDerivedData()` computes derived values **and never writes to the database**.
  - `getRollData()` exposes values to roll formulas.
- **Sheets:** `ApplicationV2` with `HandlebarsApplicationMixin`.
  - Use `static DEFAULT_OPTIONS`, `static PARTS` and `static TABS`.
  - Actions are **static** handlers referenced in `DEFAULT_OPTIONS.actions`.
  - Use the built-in drag-drop and tab handling rather than hand-rolled versions.
- **Form handling:** let `submitOnChange` and the default form processing save data. Override `_processFormData` only when unavoidable. When you do, keep it synchronous, call `super`, and return the data; don't call `update()` yourself.
- **Database writes:** batch them (one `update()` with several fields, `createEmbeddedDocuments` with arrays). Never write during `render`, `prepareData` or getters. UI-only state, such as edit mode or open tabs, lives on the sheet instance, not in the document.
- **Permissions:** check `isOwner` or `game.user.isGM` before acting. Changes to documents a player doesn't own go through the GM proxy (DEV_PLAN D-17), never around permissions.
- **Status effects** are `ActiveEffect`s registered through `CONFIG.statusEffects`. Mechanical modifiers flow through the modifier pipeline (D-08).
- **Flags** use our namespace only: `flags.storyform.*`.
- **Localization:** every user-visible string goes through `game.i18n.localize`/`format` or a template's `{{localize}}`.
- **Compatibility:** no deprecated APIs. When Foundry logs a deprecation warning for our code, file an issue. `system.json` `compatibility.verified` matches the build we actually tested.

## 6. Data, schema and migrations

- **The schema is a contract.** Renaming, removing or retyping a field **requires a migration** (`migrateData()` plus the world migration runner) and a CHANGELOG entry, in the same commit.
- **Never edit live world data by hand to fix a bug.** Fix the code and, if needed, ship a migration.
- **Defaults are deliberate.** Each field's `initial` value matches the rules (for example, PCs start with 5 Hero Dice and NPCs with 0, per R-08).
- **Use the narrowest field type:** `NumberField` with `integer`/`min`/`max` for numbers, `StringField` with `choices` for enums, `ArrayField`/`SchemaField` for structure.
- **Enum keys are stable identifiers** (`"melee"`, `"missile"`, `"gun"`). Labels are localized separately. Never use display text as a key.

## 7. Templates, styles, accessibility and localization

**Templates (Handlebars)**
- Use semantic HTML: headings in order, `<label for>` on inputs, lists for lists, tables only for tabular data.
- Anything clickable is a **`<button type="button">`** (or a real link), never a bare `<a>` or `<span>`. That makes it keyboard-accessible by default.
- Icon-only buttons have an `aria-label`, and `data-tooltip` where helpful.
- Every editable input has a `name` that matches a real schema path (`system.…`). Derived values are displayed read-only with no `name`.
- Keep logic in JavaScript (`_prepareContext`), not in templates. Templates only display prepared values.
- Use one partial per reusable block. No copy-pasted markup between sheets.

**Styles (LESS)**
- Scope everything under `.storyform` so styles can't leak into Foundry or other modules.
- Use the design tokens (`--sf-*`) for every color, spacing step and font size. No hard-coded hex values outside the token file.
- Support both of Foundry v13's light and dark themes, and meet WCAG 2.2 AA contrast (4.5:1 for text).
- Keep visible `:focus-visible` outlines. Never remove focus styles.
- No inline `style=""` attributes. Edit the LESS source, never the compiled CSS by hand.

**Localization**
- Every visible string is a key in `lang/en.json`, named `STORYFORM.<Area>.<Name>`. Existing flat keys get renamed to this pattern when their file is next changed.
- Write keys for whole sentences with placeholders (`game.i18n.format`), not concatenated fragments, so other languages can reorder words.

## 8. Rules fidelity

- **The rulebook decides behavior.** The master copy is the GM's Guide `.docx`, with official clarifications in `rules/RULINGS.md` (private). The code must match the current rulings.
- **Never invent a rule in code.** If the rules are silent or contradictory, open an issue labeled `needs:owner` and build the simplest configurable version until it is ruled.
- **Open questions stay configurable.** For questions still in playtesting (healing, NPC actions, Hero Dice buttons, personality traits, stakes on the roll card), use settings or manual controls with rules-as-written defaults.
- **Cite the ruling** in code comments and tests (`R-xx`), so rule changes are traceable.
- **The rules text is private and all rights reserved.** Never paste passages from the rulebook into the public repo, code comments, commit messages or public compendium entries. Public content uses short mechanical descriptions only (DEV_PLAN D-22).

## 9. Content data

- Content is authored **only in source files** (`content/` YAML, and the private rules Markdown for journals) and built by the pipeline. Never hand-edit compendium entries inside Foundry; edits there are lost.
- Each record has a stable slug and a deterministic ID. Never reuse an ID for a different thing.
- The validator must pass: damage ceilings, property budgets, tier floors, and valid property and skill keys.
- Every record carries its source (book version and section) in flags, for traceability.

## 10. Testing

- **Pure rules math has unit tests** (`node --test`, in `tests/unit/`). Every rule test cites the ruling it checks:
  ```js
  test("R-01: a total equal to the DC fails under the core rule", () => { … });
  ```
- **Test names describe behavior:** "when X, then Y". Not `test1`.
- **Cover the edges:** natural 1/20, DC floors (8 and 5), the cap of 5, zero and negative damage after DR, empty and missing data.
- **Bugs get a regression test or a checklist step** before they're marked fixed. Prove it fails, then prove it passes.
- **Each story has a manual test script** (steps plus expected result) for anything that needs Foundry. The regression checklist (`tests/REGRESSION.md`) runs before every release.
- **Don't merge red.** Failing tests or lint block a commit from going to `main`.

## 11. Git and commits

- **Author:** all commits are authored under the project owner's name and email. AI-assisted work is still committed under the owner's identity.
- **Who does what:** the team makes commits locally. **Only the owner pushes, tags and publishes releases.**
- **Branches:**
  - `dev` is the integration branch; day-to-day work happens there.
  - `main` holds released code only.
  - Use short-lived branches (`fix/…`, `feat/…`) for larger work when useful.
- **Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/):** `type(scope): summary`.
  - Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `content`, `style`, `perf`.
  - The summary is imperative, ≤ 72 characters, with no trailing period: `fix(sheet): save weapon properties once per change`.
  - The body explains **why** and anything surprising, and references the story or issue (`Sprint 0 · S0-05`, `Closes #12`).
- **One logical change per commit.** Don't mix formatting, refactors and fixes. A reviewer should be able to read every commit on its own.
- **Never commit** secrets, private rules text, planning documents, build output, or files with unclear licensing. `.gitignore` guards most of these; `git status` before every commit guards the rest.
- **Never rewrite published history** without the owner's explicit approval. The one-time font purge was approved.
- **Line endings** are normalized by `.gitattributes` (LF in the repo). Don't commit whole-file line-ending churn.

## 12. Security, privacy and licensing

- **No secrets in the repo, ever:** API keys, tokens (including the Foundry release token), passwords, license keys. Secrets live in GitHub Actions secrets or local, git-ignored files.
- **No personal information** in code, content, comments or test data beyond the owner's chosen commit identity.
- **Only ship assets we have the rights to.** Fonts need a license that allows redistribution (Inter is OFL, so it's fine). Current images are AI-generated placeholders, to be replaced or confirmed before 1.0. Record the source of every asset.
- **Dependencies:** dev-only tooling, pinned with a committed lockfile. Add a dependency only when it clearly earns its place, and prefer well-maintained ones.
- **Untrusted input:** never inject user-entered text as raw HTML. Use Foundry's enrichment/sanitizing (`TextEditor.enrichHTML`) and Handlebars' default escaping. Only use `{{{triple-stash}}}` on enriched, trusted content.

## 13. Performance

- `prepareData` and render paths run often, so keep them cheap: no database writes, no logging, no repeated expensive lookups.
- Re-render only what changed (render specific parts where Foundry supports it).
- Avoid per-frame or per-token work in hooks unless it's necessary.

## 14. Code review checklist

Every change is reviewed against this list before it's committed to `dev`. For AI-written code, the reviewer is a separate pass that didn't write it.

- [ ] Does it do what the story's acceptance criteria say, and nothing more?
- [ ] Are names clear and consistent with section 2 and the game's vocabulary?
- [ ] Is it well documented per section 3: file header, JSDoc on public API, why-comments, ruling citations?
- [ ] Any magic numbers or duplicated rule values?
- [ ] Any database writes in render or prepare code, or UI state stored in documents?
- [ ] Is every visible string localized? Are buttons accessible and focusable?
- [ ] Schema changed? If so, is there a migration and a CHANGELOG entry?
- [ ] Are there tests, or a manual test script, and do they pass?
- [ ] Any secrets, private rules text or unlicensed assets?
- [ ] Commit message follows the convention and explains why?

## 15. Definition of Done

A story is done when **all** of these are true:

1. Acceptance criteria are met and demonstrated, by its manual test script or automated tests.
2. It works in Foundry v13 (build 351) with no console errors and debug logging off.
3. Code follows this guide and has passed the review checklist above.
4. Pure logic has unit tests; `npm run validate` (static checks: i18n, `data-action` handlers, `name="system.*"` fields, template paths, manifest, macro syntax) passes with 0 errors.
5. Every user-visible string is in `lang/en.json`.
6. Schema changes include a migration and a CHANGELOG line.
7. Docs are updated where behavior changed: README, CHANGELOG, help text, rulings citations.
8. It's committed to `dev` under the owner's name with a conventional commit message.
9. **PO-session readiness** (Sprint 0 retro, action 1). Anything the PO will run in a test session passes this gate the day before.

   **The limitation, stated plainly:** the team has **no live Foundry**. The licence and the app are on the PO's machine only, so nobody on the team can run a macro or snippet in v13 before the PO does. The gate catches what can be caught without Foundry and labels the rest.
   - **Stubbed-`game` harness:** every PO macro and console snippet runs in Node (`tests/`) against fake `game` collections, so typos and wrong API paths (like Sprint 0's `documentClass.collection`) fail before the session.
   - **Static checks:** `npm run validate` passes, including the syntax check on macros.
   - **Snippet rules** (checked by Jordan):
     - It starts with a space, because the PO's console drops the first pasted character.
     - It has no top-level `await`; it uses `.then(...)`.
     - It is standalone: it re-finds its documents with `game.actors.getName(...)` / `game.items.getName(...)` and relies on no shortcut from an earlier paste.
     - Shell commands are Windows PowerShell 5-safe: no quoted `--jq`; pipe to `ConvertFrom-Json` instead.
     - Paths sit under `%USERPROFILE%`, not the OneDrive-redirected Desktop.
   - **Live-only steps are labelled.** Any step only live Foundry can verify (real Foundry APIs, rendering, the database) is marked **"first live run — PO"** in the script, with a fallback: what to do and what to record if it fails.
   - After any UI merge, the script asks the PO for screenshots of all 8 sheet types at the start of the session.
   - The session script takes 60 minutes or less.
   - Every instruction to the PO is in one final message, never spread between tool calls.

   Nadia confirms the gate was followed before each session.
