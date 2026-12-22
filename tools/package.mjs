// Builds the release zip from a git ref, so only committed files can ever be shipped.
// Usage: npm run package [-- <git-ref>]   (default ref: v<version from system.json>)
// Output: dist/storyform-<version>.zip with system.json at the zip root.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Allow-list of paths that go into the release (REL-13). It must match the table in
 * docs/RELEASING.md; change both in the same commit. Anything not listed stays out: the rest
 * of assets/ (placeholder art no feature displays), less/, docs/, tests/, tools/, rules/,
 * planning/, dotfiles and Node files.
 */
const RELEASE_PATHS = [
  "system.json",
  "storyform.mjs",
  "storyform.css",
  "module",
  "templates",
  "lang",
  // Only the fonts subfolder: storyform.css loads Inter from here; OFL.txt is its licence.
  "assets/fonts",
  "LICENSE",
  "NOTICE",
  "CHANGELOG.md"
];
/** Included only if present at the chosen ref: compiled packs arrive with the content pipeline (E10). */
const OPTIONAL_RELEASE_PATHS = ["packs"];

/** Runs git in the repo root and returns trimmed stdout. */
function git(...args) {
  return execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();
}

/** True if `entryPath` is tracked at `ref`. */
function existsAtRef(ref, entryPath) {
  return git("ls-tree", "--name-only", ref, "--", entryPath) !== "";
}

const manifest = JSON.parse(readFileSync(path.join(repoRoot, "system.json"), "utf8"));
const ref = process.argv[2] ?? `v${manifest.version}`;

try {
  git("rev-parse", "--verify", "--quiet", `${ref}^{commit}`);
} catch {
  console.error(
    `Git ref "${ref}" not found. Tag the release first, or pass a ref: npm run package -- dev`
  );
  process.exit(1);
}

const refManifest = JSON.parse(git("show", `${ref}:system.json`));
if (ref.startsWith("v") && ref !== `v${refManifest.version}`) {
  console.error(
    `Tag ${ref} does not match system.json version ${refManifest.version} at that tag.`
  );
  process.exit(1);
}

const missingPaths = RELEASE_PATHS.filter((entryPath) => !existsAtRef(ref, entryPath));
if (missingPaths.length > 0) {
  console.error(`Required release paths missing at ${ref}: ${missingPaths.join(", ")}`);
  process.exit(1);
}

const includedPaths = [
  ...RELEASE_PATHS,
  ...OPTIONAL_RELEASE_PATHS.filter((entryPath) => existsAtRef(ref, entryPath))
];
const outputDir = path.join(repoRoot, "dist");
mkdirSync(outputDir, { recursive: true });
const zipPath = path.join(outputDir, `storyform-${refManifest.version}.zip`);

git("archive", "--format=zip", "-o", zipPath, ref, "--", ...includedPaths);
console.log(`Built ${path.relative(repoRoot, zipPath)} from ${ref}`);
console.log(`Included: ${includedPaths.join(", ")}`);
console.log(
  "Next: check the listing (unzip -l, or open it in Explorer) and run the install smoke test."
);
