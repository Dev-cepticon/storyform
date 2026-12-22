# Sprint 1 · PO Session 1 (Mon 28 Dec, 60 min including a 15-minute retest)

**Goal:** prove the new tooling runs on your Windows machine, turn on CI on GitHub, smoke-test the constants and settings change (E04), and check the new look (tokens and the S3 label fixes) in dark and light themes.
**Stories:** S1-01 tooling · S1-03 CI · S1-04 constants and settings · S1-11 tokens · S1-12 label fixes.
**Build:** `dev` with S1-01 to S1-04, S1-06, S1-11 and S1-12 merged. **This build includes the S1-06 migration.** Any world created before it asks to update its data when you open it. The migration test itself is in Session 2, on a copy of your real world. **Today, open only the new empty world from block C.** If an update dialog appears in any other world, click **Not now**.

**Readiness gate (DoD 9), checked by Jordan on 22 Dec:**

- Every console snippet below passes the snippet rules, and `tests/unit/po-scripts.test.mjs` runs each one on its own against the stubbed-`game` harness with no error. The fixture macro passes the same harness.
- **The limit:** the team has no live Foundry, so a harness pass only means "no obvious runtime errors against a fake world". Steps marked **🔶 first live run — PO** are ones only your Foundry can verify. Each has a fallback: what to do and what to record if it fails.

**Before you start**

- Use Firefox, as last time. Keep the console (F12) open, and clear its input before every paste (**Ctrl+A**, **Delete**).
- Every console line below starts with a space on purpose. Paste it exactly as written.
- Save screenshots under `%USERPROFILE%\storyform-qa\S1\`, not on the Desktop (it's redirected to OneDrive).

---

## A · Tooling on Windows (5 min) · S1-01

Open **PowerShell** and go to your system folder:

```powershell
cd $env:LOCALAPPDATA\FoundryVTT\Data\systems\storyform
git switch dev
git status -sb
node --version
npm ci
npm run build
npm run lint
npm run validate
npm test
```

| ✓   | Check              | Expected                                                                          |
| --- | ------------------ | --------------------------------------------------------------------------------- |
|     | `git status -sb`   | `## dev…` with no modified files                                                  |
|     | `node --version`   | `v22` or higher                                                                   |
|     | `npm ci`           | Finishes with "added … packages". Warnings are fine; red `ERR!` lines are not.    |
|     | `npm run build`    | No errors; `storyform.css` is rebuilt                                             |
|     | `npm run lint`     | 0 errors                                                                          |
|     | `npm run validate` | `validate: 8 checks, 0 error(s)`. A warning listing unused i18n keys is expected. |
|     | `npm test`         | `# fail 0`                                                                        |

🔶 **First live run — PO** (the team runs these on Linux, not Windows). **Fallback:** if any command fails, copy the last 20 lines of its output into the results and carry on with block C. Foundry doesn't need these commands; it uses the committed `storyform.css`.

## B · Push, see CI green, then protect `main` (10 min) · S1-03

Do these in order. **Protect `main` only after the first CI run is green.**

```powershell
gh auth refresh -s workflow
git push origin dev
gh run list --limit 3
```

1. `gh auth refresh -s workflow` opens a browser page once to approve the extra `workflow` permission. GitHub rejects a push that adds a workflow file (`.github/workflows/ci.yml`) without it. If `git push` still says it was refused because of a workflow, run `gh auth setup-git` and push again.
2. On github.com, open the repo → **Actions**. If GitHub asks, click **"I understand my workflows, go ahead and enable them"**. If no run for `dev` appears within a minute (Actions was off during the push), click **CI → Run workflow → Branch: dev → Run workflow**.
3. Open the newest **CI** run for `dev` and wait for it to finish (about 2 minutes). `gh run list --limit 3` shows the same.
4. **Only if it's green:** **Settings → Rules → Rulesets → New ruleset → New branch ruleset.** Use these settings:
   - Name: `protect-main`
   - Enforcement: **Active**
   - Target branches: **Add target → Include by pattern** → `main`
   - Tick **Restrict deletions** and **Block force pushes**.
   - Tick **Require status checks to pass** → **Add checks** → type `Lint, build, validate, test` and pick it. Leave **Require a pull request** unticked.
   - Click **Create**.

**From now on, releases fast-forward `main`.** With this ruleset, the `git merge --no-ff dev` we used for 0.2.6 would be rejected, because it creates a new commit CI hasn't checked. The next release goes: push `dev` → CI green on that exact commit → fast-forward `main` and tag **locally** → build and smoke-test the zip → only then `git push origin main vX.Y.Z`. `docs/RELEASING.md` steps 4–8 have the details. Nothing to merge back afterwards.

| ✓   | Check                         | Expected                                                                                                                        |
| --- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
|     | `gh auth refresh -s workflow` | The browser approval completes; the terminal says the token was refreshed                                                       |
|     | `git push origin dev`         | Pushes with no rejection                                                                                                        |
|     | `gh run list --limit 3`       | The newest run is on `dev`, then shows **completed / success**                                                                  |
|     | The Actions run page          | The job **Lint, build, validate, test** has a green tick, including the step "Committed storyform.css matches the LESS sources" |
|     | The ruleset list              | `protect-main` is **Active** on `main` (created after the green run)                                                            |

🔶 **First live run — PO** (the workflow has never run on GitHub). **Fallback:** if the run is red, copy the run's URL and the name of the failing step into the results, and **don't create the ruleset yet**. A required check that fails would block the next release. Kwame fixes it, and the ruleset moves to Session 2.

## C · World, fixtures and E04 smoke test (5 min) · S1-04

1. In Setup, create a **new world** `storyform-qa-s1` (Storyform system) and launch it. A new, empty world is stamped with the current data version, so **no update dialog should appear**. If one does, click **Not now** and note it.
2. Run the fixture macro (`tests/fixtures/s0-fixture.js`) as a GM script macro, as in Session B. Expect a notification: "deleted 0, created 9 items and 2 actors".
3. Do the checks below.

| ✓   | Check                                                       | Expected                                                                                                                                               |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
|     | The world loads; open all 8 SF-QA sheets once               | No red errors. Skill, ability, size and stance labels are words, not `STORYFORM.…` keys.                                                               |
|     | **Game Settings → Configure Settings → Storyform**          | A **"Debug logging"** setting exists. Turn it on, open a sheet: `Storyform \|` lines appear in the console. Turn it off: they stop (no reload needed). |
|     | Console: ` game.settings.get("storyform", "schemaVersion")` | `1` (a new world starts at the current data version)                                                                                                   |

🔶 **First live run — PO** (settings registration, CONFIG at `init`, and the new-world stamp from S1-06). The fixture macro still writes the 0.2.x field name `oncePerturn`; the class sheet in D1 row 5 should show both "Once per Round" entries, which is an early sign the read-time migration works. **Fallback:** if a sheet shows raw `STORYFORM.…` keys, screenshot it and note which label. If the setting is missing, record it and carry on.

## D · New look: theme probe, then 8 sheets in dark and light (17 min) · S1-11, S1-12

### D0 · Theme probe (2 min, do this first)

1. **Game Settings → Configure Settings → Core → Appearance:** set the **Interface** theme to **Dark** and the **Applications** theme to **Light**. Save.
2. Open `SF-QA Character` and make sure the chat log is visible.
3. Paste this into the console, then copy the printed table into the results:

<!-- prettier-ignore -->
```js
 (() => { const sheet = document.querySelector(".application.storyform"); const chat = document.querySelector("#chat-log, #chat"); const themeOf = (el) => el ? [...el.classList].filter(c => c === "themed" || c.startsWith("theme-")).join(" ") || "(none)" : "(not found)"; const ancestors = (el) => { const out = []; for (let n = el?.parentElement; n; n = n.parentElement) { const t = themeOf(n); if (t !== "(none)") out.push(`${n.tagName.toLowerCase()}${n.id ? "#" + n.id : ""}: ${t}`); } return out.join(" | ") || "(none)"; }; console.table({ sheet_self: themeOf(sheet), sheet_ancestors: ancestors(sheet), chat_self: themeOf(chat), chat_ancestors: ancestors(chat), body: themeOf(document.body), sheet_text_muted: sheet ? getComputedStyle(sheet).getPropertyValue("--sf-text-muted") : "(no sheet)" }); })();
```

**Expected:** `sheet_text_muted` is `#585f66` (light tokens, because Applications is Light), and the chat ancestors show `theme-dark`.
🔶 **First live run — PO** (how v13 marks themes is unverified). **Fallback:** if `sheet_text_muted` reads `#9aa3ab` or is empty, paste the table and carry on. The theme selectors get fixed afterwards.

4. Set both themes back to the same value before D1.

### D1 · Dark theme (7 min)

Set Interface = **Dark** and Applications = **Dark**. Open each sheet at its default size and take one screenshot per sheet (`S1-dark-<name>.png`).

| #   | Sheet                           | Text readable | Nothing clipped at the left edge | Specific check                                                                                |
| --- | ------------------------------- | ------------- | -------------------------------- | --------------------------------------------------------------------------------------------- |
| 1   | `SF-QA Character` (Details tab) | ☐             | ☐                                | Press **Tab** a few times: a **gold outline** moves between controls ☐                        |
| 2   | `SF-QA NPC`                     | ☐             | ☐                                | Scroll down: the biography shows ☐                                                            |
| 3   | `SF-QA Weapon`                  | ☐             | ☐                                | The header reads **"Category [Melee ▾] Tier [n ▾]"**, with no "—" ☐                           |
| 4   | `SF-QA Armor`                   | ☐             | ☐                                | The header reads **"Tier [n ▾]"** ☐                                                           |
| 5   | `SF-QA Class`                   | ☐             | ☐                                | The "Once per Round" list and the skill modifiers are fully visible ☐                         |
| 6   | `Elf` (race), Details tab       | ☐             | ☐                                | Turn edit mode on and hover the portrait: the tooltip reads **"Change image"** ☐              |
| 7   | `SF-QA Background`              | ☐             | ☐                                | The modifier type dropdown shows the type options ☐                                           |
| 8   | `SF-QA Derp`                    | ☐             | ☐                                | Tick "Grants Situational Bonus": the **"Bonus Value"** label is complete (not "onus Value") ☐ |

Then on `SF-QA Character`, **roll one skill** (0 Hero Dice) and **attack** with `SF-QA Weapon` until you get a hit and a damage card.

- ☐ Each chat card has its own dark panel with a border. The skill name is bright, "DC n" is grey, and the outcome **word** ("Success"/"Failure") is green/red.
- ☐ Take one screenshot of the **weapon sheet next to the chat cards**: `S1-dark-weapon-chat.png`.
- ☐ **Font:** in Firefox, right-click any sheet text → **Inspect** → **Fonts** tab: it shows **Inter**. (If it shows Segoe UI or Arial, note it: the font file didn't load.)

### D2 · Light theme (7 min)

Set Interface = **Light** and Applications = **Light**. Repeat D1 exactly, saving `S1-light-<name>.png` and `S1-light-weapon-chat.png`. Extra checks:

- ☐ Sheet backgrounds are light with dark text, and no dark panel is left inside a light window. The Weapon, Armor, Class, Background and Derp sheets matter most.
- ☐ The focus outline is **dark blue** and visible.
- ☐ Chat cards are light panels with dark text, and the outcome words are dark green/red.

**Known, not failures:** controls are still core Foundry inputs (restyled in E28/E40). The light theme is a skeleton (polished in E50). Race-sheet labels may wrap instead of clipping.

---

## E · Wrap-up (3 min) and retest (≤ 15 min)

Paste the results table below (and the screenshot folder) into the session thread. Any ❌ gets a fix and a retest of only that row, in this session or at the start of Session 2.

## Results

**Date:** ______ · **Foundry build:** ______ · **Browser:** ______ · **`dev` commit:** ______

| Block | Check                                               | Result         | Notes    |
| ----- | --------------------------------------------------- | -------------- | -------- |
| A     | node / npm ci / build / lint / validate / test      |                |          |
| B     | push · CI run green · ruleset `protect-main` active |                | run URL: |
| C     | world loads, 8 sheets, labels are words             |                |          |
| C     | Debug logging setting on/off                        |                |          |
| C     | `schemaVersion` = 1                                 |                |          |
| D0    | theme probe table                                   |                | paste    |
| D1/D2 | 8 sheets readable, nothing clipped                  | dark ☐ light ☐ |          |
| D1/D2 | Weapon Category + Tier labels; Armor Tier           | dark ☐ light ☐ |          |
| D1/D2 | "Change image" tooltip                              | dark ☐ light ☐ |          |
| D1/D2 | Chat cards readable, outcome in words               | dark ☐ light ☐ |          |
| D1/D2 | Focus outline visible when tabbing                  | dark ☐ light ☐ |          |
| D1    | Inter is the rendered font                          |                |          |
| D1/D2 | Screenshots: 9 per theme (8 sheets + weapon/chat)   | dark ☐ light ☐ |          |

**Time budget:** A 5 · B 10 · C 5 · D 17 · E 3 = 40 min, plus up to 15 min of retest.
