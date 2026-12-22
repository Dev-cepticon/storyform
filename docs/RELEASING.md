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

Command, run from the repo root with the tag `vX.Y.Z`:

```sh
git archive --format=zip -o storyform-X.Y.Z.zip vX.Y.Z system.json storyform.mjs storyform.css module templates lang assets/fonts LICENSE NOTICE CHANGELOG.md
tar -tf storyform-X.Y.Z.zip
```

`tar -tf` lists a zip on Windows 10/11 (PowerShell) and macOS. On Linux, use
`unzip -l` instead. Once the tooling branch is merged, `npm run package` runs the same
allow-list.

## Checklist

1. Session results are in: 0 open S1/S2 bugs, and known S3/S4 issues are
   listed in the CHANGELOG.
2. On `dev`: `system.json` version is bumped and `compatibility.verified` is set
   to the build you tested. The CHANGELOG has a dated `[X.Y.Z]` section with
   Upgrade notes and Known issues, and no placeholder bullets. An empty
   `[Unreleased]` section sits above it.
3. Schema check: `git diff vPREVIOUS -- module/data` shows no renamed or
   removed fields. If it does, a migration exists and was tested.
4. Merge `dev` → `main`, create the annotated tag, push both.
5. Build the zip from the tag and check the listing against the allow-list.
6. Smoke test: install the zip into a clean `Data/systems/storyform`, start a
   new world, and check there are no console errors.
7. Create the GitHub release from the tag. Attach the zip and `system.json`,
   use the CHANGELOG section as the notes, and tick **Set as a pre-release**
   (before 1.0). Publish.
8. Merge `main` back into `dev`.

If anything fails after the tag is pushed, **don't move or delete the tag**.
Keep the GitHub release as a draft and fix forward with the next patch version.
