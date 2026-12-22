# Releasing Storyform

This is how a release is made until the automated pipeline (E32) exists. The
team prepares the release on `dev`. **Only the owner merges to `main`, tags,
pushes and publishes.**

## Versioning

- Plain `MAJOR.MINOR.PATCH` in `system.json`, with no `-beta` suffixes.
- Every release before 1.0.0 is published as a GitHub **pre-release**.
- A patch release (0.2.5 → 0.2.6) contains bug fixes and default values only.
  If a schema field is renamed or removed, that needs a minor version and a
  migration.

## What goes in the release zip (allow-list)

The zip is built **from the tag** with `git archive`, so only committed files
can be shipped. It contains exactly these paths, with `system.json` at the
root of the zip:

| Path | Why |
|---|---|
| `system.json` | The manifest Foundry reads |
| `storyform.mjs` | Entry point |
| `storyform.css` | Compiled styles |
| `module/` | System code |
| `templates/` | Sheet templates |
| `lang/` | Localization |
| `assets/fonts/` | The bundled Inter font that `storyform.css` loads, plus `OFL.txt`, its licence (the OFL requires the licence to ship with the font) |
| `LICENSE` | MIT terms for the code (MIT requires the notice to travel with copies) |
| `NOTICE` | Says MIT covers code only; rules, content and placeholder art are reserved |
| `CHANGELOG.md` | Release notes |

Never in the zip: `less/`, `docs/`, `tests/`, `tools/`, the rest of `assets/`,
`rules/`, `planning/`, dotfiles, Node files.

Apart from `assets/fonts/`, `assets/` holds placeholder concept art that no shipped feature displays.
(The race sheet builds a banner style that points at it, but no template or
stylesheet uses that style.) The art joins the allow-list when a feature
actually displays it and the rights are confirmed.

Build it from the repo root with the tag `vX.Y.Z` in place:

```powershell
npm run package
tar -tf dist\storyform-X.Y.Z.zip
```

`npm run package` (`tools/package.mjs`) reads the version from `system.json`, builds from the
tag `vX.Y.Z`, refuses if a required path is missing, and writes `dist\storyform-X.Y.Z.zip`.
`dist\` is git-ignored. Without Node, the equivalent is:

```powershell
New-Item -ItemType Directory -Force dist | Out-Null
git archive --format=zip -o dist/storyform-X.Y.Z.zip vX.Y.Z system.json storyform.mjs storyform.css module templates lang assets/fonts LICENSE NOTICE CHANGELOG.md
```

`tar -tf` lists a zip on Windows 10/11 (PowerShell) and macOS. On Linux, use `unzip -l` instead.

## Checklist

1. Session results are in: 0 open S1/S2 bugs, and known S3/S4 issues are
   listed in the CHANGELOG.
2. On `dev`: `system.json` version is bumped and `compatibility.verified` is set
   to the build you tested. The CHANGELOG has a dated `[X.Y.Z]` section with
   Upgrade notes and Known issues, and no placeholder bullets. An empty
   `[Unreleased]` section sits above it.
3. Schema check: `git diff vPREVIOUS -- module/data` shows no renamed or
   removed fields. If it does, a migration exists and was tested.
4. **CI green on the exact commit.** Push `dev` and wait for its CI run
   (**Lint, build, validate, test**) to finish, then compare the run's commit with yours:
   `gh run list --branch dev --limit 1 --json headSha,status,conclusion | ConvertFrom-Json`
   and `git rev-parse dev`. The two SHAs must be equal, with `status` = `completed` and
   `conclusion` = `success`. (No `--jq`: PowerShell 5 mangles its quotes.)
5. **Fast-forward and tag, locally only.** Nothing below is pushed until the smoke test passes.
   `git switch main`, `git merge --ff-only dev`, `git tag -a vX.Y.Z -m "Storyform X.Y.Z"`.
   **Why fast-forward only:** the `protect-main` ruleset requires the CI check on every commit
   that reaches `main`. A `--no-ff` merge creates a new commit that CI hasn't checked, so GitHub
   rejects the push. A fast-forward moves `main` to the commit CI already passed on `dev`. If
   `--ff-only` refuses (because `main` has a commit `dev` lacks), stop: merge `main` into `dev`
   first, push `dev`, wait for green, then retry. A pull request from `dev` to `main` also works,
   but then tag the merged commit only after the smoke test below.
6. Build the zip from the local tag with `npm run package` and check the listing
   (`tar -tf dist\storyform-X.Y.Z.zip`) against the allow-list.
7. **Smoke test.** On the owner's machine the repo *is* `Data\systems\storyform`, so move it
   aside first:
   1. Stop Foundry.
   2. In `Data\systems\`, rename `storyform` to `storyform-dev`. The zip moves with it, to
      `storyform-dev\dist\`.
   3. Create an empty `storyform` folder and unzip `storyform-dev\dist\storyform-X.Y.Z.zip`
      into it. `system.json` must sit directly in `storyform\`.
   4. Start Foundry, create a new world, and check: the version shows, no console errors, and
      no `Storyform |` debug lines.
   5. Stop Foundry, delete the unzipped `storyform` folder, and rename `storyform-dev` back to
      `storyform`. Keep the zip for step 9.

   **If it fails:** nothing is public yet. Run `git tag -d vX.Y.Z`, `git switch dev`,
   `git fetch origin`, then `git branch -f main origin/main` to put local `main` back.
   Fix on `dev` and start again from step 1.
8. **Push only now:** `git push origin main vX.Y.Z`.
9. Create the GitHub release from the tag. Attach the zip and `system.json`,
   use the CHANGELOG section as the notes, and tick **Set as a pre-release**
   (before 1.0). Publish.
10. Nothing to merge back: after a fast-forward, `main` and `dev` point at the same commit.
    (Releases before 0.3.0 used `--no-ff` merges; `dev` already contains them.)

If anything fails after the tag is pushed, **don't move or delete the tag**.
Keep the GitHub release as a draft and fix forward with the next patch version.
