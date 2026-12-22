# Development setup

How to work on the Storyform system locally. You need **Node.js 22 LTS or newer** (see `.nvmrc`) and Git.

## 1. Link the repo into Foundry

Foundry loads systems from `Data/systems/<id>`, and the code expects the folder to be called `storyform`.

- **Windows (PowerShell, run as administrator or with Developer Mode on):**
  `New-Item -ItemType SymbolicLink -Path "$env:LOCALAPPDATA\FoundryVTT\Data\systems\storyform" -Target "C:\path\to\storyform"`
  (A directory junction also works without admin: `cmd /c mklink /J "<Data>\systems\storyform" "C:\path\to\storyform"`.)
- **macOS / Linux:** `ln -s /path/to/storyform ~/.local/share/FoundryVTT/Data/systems/storyform` (adjust to your Data path).

## 2. Install and build

```sh
npm ci          # installs the exact tool versions from package-lock.json
npm run build   # compiles less/ into storyform.css
npm run watch   # rebuilds storyform.css on every LESS save (Ctrl+C to stop)
```

`storyform.css` is still committed until the end of M0 (DEV_PLAN D-11). Always commit it together with the LESS change that produced it, built with `npm run build`, never by hand.

## 3. Checks before committing

| Command                | What it does                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `npm run lint`         | ESLint on all JavaScript. Errors block a commit; warnings are the existing backlog.  |
| `npm run validate`     | Foundry-free checks: manifest fields and paths, template paths in code and partials. |
| `npm test`             | Unit tests (`node --test "tests/**/*.test.mjs"`; pass a glob, not a folder path).    |
| `npm run format:check` | Reports files Prettier would change.                                                 |

## 4. Releases

The owner tags and publishes. `npm run package` builds `dist/storyform-<version>.zip` **from the tag** `v<version>` with `git archive`, so only committed files are included. Pass another ref to build a test zip: `npm run package -- dev`.

## 5. Line endings on Windows

The repo stores LF (`.gitattributes`). Keep Git's default `core.autocrlf` behaviour, and let your editor follow `.editorconfig`. If `git status` shows every file as changed after a checkout, run `git add --renormalize .` and check `git diff --cached --stat` shows no content changes.

## Pending: one-time formatting commit

Prettier is configured but the code has **not** been reformatted yet, so the 0.2.6 hotfix diffs stay readable. After the `v0.2.6` tag, on its own branch with nothing else in flight:

```sh
npm run format
npm run build && npm run validate && npm test
git commit -am "style: format with prettier"
```

Then add that commit's hash to a `.git-blame-ignore-revs` file so `git blame` skips it.

## GitHub milestones, labels and issues

`tools/create-github-issues.mjs` turns a sprint's `ISSUES.md` (kept in the private planning folder) into GitHub milestones, labels and issues using the GitHub CLI (`gh auth login` first). It is a **dry run by default**; add `--apply` to create things. Existing labels, milestones and issue titles are skipped, so it is safe to run again.

```powershell
node tools/create-github-issues.mjs --file ..\planning\sprints\sprint-00\ISSUES.md          # preview
node tools/create-github-issues.mjs --file ..\planning\sprints\sprint-00\ISSUES.md --apply  # create
```

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request to `dev` and `main` (and by hand from the Actions tab). It needs no secrets and has read-only access. Steps, in order: `npm ci` → `npm run lint` → `npm run build` → a check that the committed `storyform.css` matches what the build produced → `npm run validate` → `npm test`. If CI fails on the CSS step, run `npm run build` and commit `storyform.css` with the LESS change.

Issue forms live in `.github/ISSUE_TEMPLATE/`: bug report, rules question and feedback. All of them remind reporters not to paste rules text.
