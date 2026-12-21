# Session C · Release 0.2.6 (Mon 28 Dec, 35 min)

**Goal:** publish `v0.2.6` as a GitHub **prerelease** and prove the zip installs cleanly. This is story S0-14. It follows the release checkpoint in the sprint plan (§7). **Kwame (Release) owns the exact git commands.** Use his S0-14 command sheet if its wording differs from the short form below. The checks marked **QA** are the ones Jordan signs off.

**Before you start (already on `dev`, commit `chore(release): prepare 0.2.6`):** the version bump to 0.2.6 in `system.json` (verified `13.351`), the dated `CHANGELOG.md` `[0.2.6]` section with *Upgrade notes* and *Known issues*, an empty `[Unreleased]` section above it, and `docs/RELEASING.md` with the zip allow-list. LICENSE and NOTICE are already in. Session B exit: 0 S1 / 0 S2 open. **If you run this session on a day other than 28 Dec**, ask the team to change the date in the `[0.2.6]` heading first (before the tag).

---

## 1 · Pre-flight (3 min)

| ✓ | Check | Expected |
|---|---|---|
| | The S0-13 issue / Session B results | 0 S1 and 0 S2 open. Every retest done. **QA** |
| | `git switch dev` then `git log --oneline -5` | The top commits include `chore(release): prepare 0.2.6` |
| | `git diff v0.2.5 -- module/data` (or ask the team for the output) | Only `initial` values and derived data changed. No renamed or removed fields. **QA** |
| | `system.json`: `"version": "0.2.6"`, `"verified": "13.351"`, author `Dev-cepticon`, `"license": "LICENSE"`, no `manifest` / `download` URLs | Yes |

## 2 · Merge and tag (5 min)

Run Kwame's commands. They come down to:

```bash
git switch main
git merge --no-ff dev -m "Release 0.2.6"
git tag -a v0.2.6 -m "0.2.6"
```

Nothing is pushed yet. Push only after the smoke test passes (end of step 4).

| ✓ | Check | Expected |
|---|---|---|
| | `git show v0.2.6 --stat` (first lines) | The tag points at the merge commit on `main` |

## 3 · Build and inspect the zip (5 min)

```bash
git archive --format=zip -o storyform-0.2.6.zip v0.2.6 system.json storyform.mjs storyform.css module templates lang LICENSE NOTICE CHANGELOG.md
tar -tf storyform-0.2.6.zip
```

| ✓ | Check (in the listing) | Expected |
|---|---|---|
| | `system.json` is at the root (not inside a folder) | Yes. **QA** |
| | No `rules/`, `planning/`, `tests/`, `tools/`, `docs/`, `less/` or `assets/` | None present. **QA** |
| | No font files (`.ttf`, `.otf`, `.woff`, `.woff2`) and nothing private | None. **QA** |
| | `LICENSE`, `NOTICE` and `CHANGELOG.md` are present | Yes |

## 4 · Install smoke test from the zip (12 min)

1. Stop Foundry. **Move** your current `Data/systems/storyform` folder somewhere safe (e.g. `storyform-dev-backup`). Don't delete it.
2. Unzip `storyform-0.2.6.zip` into a new, empty `Data/systems/storyform`.
3. Start Foundry. Setup → Game Systems shows **Storyform 0.2.6**.
4. Create a new world `storyform-smoke-0.2.6` and launch it. Console (F12) open.

| ✓ | Check | Expected |
|---|---|---|
| | The world loads | No red errors. No `Storyform \|` log lines (debug off). **QA** |
| | Create a character | Storyform sheet, Hero Dice **5/5** |
| | Click a skill → Roll | The chat card shows a DC and an outcome |
| | Create a weapon and open its sheet; change Tier | Saves, no errors |
| | Create an NPC; console: `game.storyform.rollSkill(game.actors.contents.find(a => a.type === "npc"), "stealth")` | A real DC (not `NaN`). Hero Dice 0/0 |
| | `Handlebars.compile('{{concat "a" "b"}}')({})` | `"ab"` |

5. Stop Foundry and put your dev folder back (or keep the zip install, your choice).
6. **Smoke test passed → push:** `git push origin main v0.2.6`.

## 5 · Publish the prerelease (7 min)

1. GitHub → Releases → **Draft a new release** → choose tag `v0.2.6`.
2. Title `Storyform 0.2.6 (hotfix)`. Paste the release notes the team prepared (the `[0.2.6]` CHANGELOG section, plain language, no R-xx IDs).
3. Attach `storyform-0.2.6.zip` and `system.json`.
4. Tick **"Set as a pre-release"**. Check the preview, then click **Publish**.

| ✓ | Check | Expected |
|---|---|---|
| | The release page | Prerelease badge. Both files are attached. The notes include *Upgrade notes* (run the NPC Hero Dice macro once as GM) and *Known issues*. **QA** |
| | Download the attached zip from the release page and compare its size with your local one | Same size |

## 6 · Merge back (3 min)

```bash
git switch dev
git merge main
git push origin dev
```

The empty `## [Unreleased]` section is already in the CHANGELOG, so nothing else is needed.

---

**Results:** Foundry build ______ · Date ______ · Tag commit ______ · Zip size ______ · Release URL ______

If step 3 or 4 fails, **don't push**: nothing is public yet. Delete the local tag (`git tag -d v0.2.6`), tell the team, and use the fallback slot on Wed 30 Dec. If step 5 fails after the push, keep the release as a draft, don't move or delete the pushed tag, and tell the team.
