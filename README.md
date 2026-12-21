# Storyform for Foundry VTT

A game system for [Foundry Virtual Tabletop](https://foundryvtt.com/) that
supports Storyform, a setting-agnostic, storytelling-first tabletop RPG played
with a d20.

> **Status:** pre-release (0.x). Expect bugs and breaking changes before 1.0.
> Back up your world before you update.

## Requirements

- Foundry VTT **v13** (tested on build 351).

## Install

Storyform is not in Foundry's package browser yet, and the manifest does not
have install or update URLs yet, so install it by hand:

1. Open the [Releases](https://github.com/Dev-cepticon/storyform/releases) page
   and download `storyform-X.Y.Z.zip` from the newest release.
2. Unzip it into your Foundry user data folder as `Data/systems/storyform`.
   The folder must be named exactly `storyform`, and `system.json` must sit
   directly inside it.
3. Restart Foundry. **Storyform** now appears under **Game Systems**, and you
   can create a world with it.

To update, back up your world, delete the old `storyform` folder, unzip the new
release in its place, and read that version's upgrade notes in the
[CHANGELOG](CHANGELOG.md).

Installing from a manifest URL inside Foundry will be supported in a later
release.

## What's new

- [CHANGELOG](CHANGELOG.md): every change, with upgrade notes and known issues.
- [Releases](https://github.com/Dev-cepticon/storyform/releases): downloads.

## Reporting a problem

Open an [issue](https://github.com/Dev-cepticon/storyform/issues). Include your
Foundry build, the Storyform version, the modules you have enabled, the steps
that cause the problem, and any red errors from the browser console (F12).

## License

- **Code:** the JavaScript, templates, styles, localization files and manifest
  are under the [MIT license](LICENSE).
- **Game rules and content:** the Storyform rules text and game content are
  **not** covered by the MIT license. They are all rights reserved, as are the
  placeholder images in `assets/`. See [NOTICE](NOTICE).

## For developers

- [Development setup](docs/DEVELOPMENT.md): link the repo into Foundry,
  install the tools, build, and run the checks.
- [Best practices](docs/BEST_PRACTICES.md): naming, documentation,
  localization, schema changes and the review checklist.
- [Releasing](docs/RELEASING.md): versioning, what goes in the zip, and the
  release checklist.

Contributions follow the conventions in those guides. The game rules are not
part of this repository.
