// Foundry-free smoke checks for the system's wiring (REL-10). Exits 1 if any check fails.
// Usage: npm run validate
// To add a check: write a function that takes a `report` object and calls report.error()/report.warn(),
// then add it to CHECKS at the bottom. S0-17 (static checks) extends this file.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Foundry serves a system's files under this URL prefix; it maps to the repo root. */
const SYSTEM_URL_PREFIX = "systems/storyform/";

/** Manifest fields every Storyform release must have. */
const REQUIRED_MANIFEST_FIELDS = [
  "id",
  "title",
  "description",
  "version",
  "compatibility",
  "authors"
];

/** Version format used by this project (DEV_PLAN D-15): plain MAJOR.MINOR.PATCH, no suffixes. */
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

/** Collects problems found by the checks. */
class Report {
  errors = [];
  warnings = [];
  error(check, message) {
    this.errors.push(`${check}: ${message}`);
  }
  warn(check, message) {
    this.warnings.push(`${check}: ${message}`);
  }
}

/** Reads and parses a JSON file relative to the repo root. Returns undefined (and reports) on failure. */
function readJson(report, check, relativePath) {
  try {
    return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
  } catch (error) {
    report.error(check, `${relativePath} is not valid JSON (${error.message})`);
    return undefined;
  }
}

/** Lists files under `relativeDir` (recursively) whose names end with one of `extensions`. */
function listFiles(relativeDir, extensions) {
  const absoluteDir = path.join(repoRoot, relativeDir);
  if (!existsSync(absoluteDir)) return [];
  return readdirSync(absoluteDir, { recursive: true })
    .map((entry) => path.join(relativeDir, entry))
    .filter((entry) => extensions.some((extension) => entry.endsWith(extension)))
    .filter((entry) => statSync(path.join(repoRoot, entry)).isFile());
}

/**
 * Returns the lines of a source file with comment-only lines blanked out, so commented-out
 * template paths (e.g. planned NPC parts) are not reported. Line numbers stay correct.
 */
function codeLines(relativePath) {
  return readFileSync(path.join(repoRoot, relativePath), "utf8")
    .split("\n")
    .map((line) => (/^\s*(\/\/|\*|\/\*)/.test(line) ? "" : line));
}

/** system.json parses, has the required fields, a plain version and the id the code expects. */
function checkManifest(report) {
  const check = "manifest";
  const manifest = readJson(report, check, "system.json");
  if (!manifest) return;
  for (const field of REQUIRED_MANIFEST_FIELDS) {
    if (manifest[field] === undefined) report.error(check, `system.json is missing "${field}"`);
  }
  if (manifest.id !== "storyform") {
    report.error(check, `id is "${manifest.id}" but code paths assume "${SYSTEM_URL_PREFIX}"`);
  }
  if (!VERSION_PATTERN.test(manifest.version ?? "")) {
    report.error(check, `version "${manifest.version}" is not plain MAJOR.MINOR.PATCH`);
  }
  if (manifest.authors?.some((author) => /your name here/i.test(author.name ?? ""))) {
    report.warn(check, "authors still contains the placeholder name");
  }
}

/** Every file the manifest points at (esmodules, styles, languages, packs) exists. */
function checkManifestPaths(report) {
  const check = "manifest-paths";
  const manifest = readJson(report, check, "system.json");
  if (!manifest) return;
  const referencedPaths = [
    ...(manifest.esmodules ?? []),
    ...(manifest.styles ?? []),
    ...(manifest.languages ?? []).map((language) => language.path),
    ...(manifest.packs ?? []).map((pack) => pack.path)
  ];
  for (const referencedPath of referencedPaths) {
    if (!existsSync(path.join(repoRoot, referencedPath))) {
      report.error(check, `system.json references "${referencedPath}", which does not exist`);
    }
  }
  for (const language of manifest.languages ?? []) {
    readJson(report, check, language.path);
  }
}

/** Every "systems/storyform/..." template path in code and every {{> "..."}} partial exists. */
function checkTemplatePaths(report) {
  const check = "template-paths";
  const pathPattern = new RegExp(`["'\`](${SYSTEM_URL_PREFIX}[^"'\`]+\\.hbs)["'\`]`, "g");
  const sourceFiles = [
    ...listFiles("module", [".mjs"]),
    "storyform.mjs",
    ...listFiles("templates", [".hbs"])
  ];
  for (const sourceFile of sourceFiles) {
    codeLines(sourceFile).forEach((line, index) => {
      for (const match of line.matchAll(pathPattern)) {
        const relativeTarget = match[1].slice(SYSTEM_URL_PREFIX.length);
        if (!existsSync(path.join(repoRoot, relativeTarget))) {
          report.error(check, `${sourceFile}:${index + 1} references missing template ${match[1]}`);
        }
      }
    });
  }
}

const CHECKS = [checkManifest, checkManifestPaths, checkTemplatePaths];

const report = new Report();
for (const runCheck of CHECKS) runCheck(report);

for (const warning of report.warnings) console.warn(`warn  ${warning}`);
for (const error of report.errors) console.error(`error ${error}`);
console.log(
  `validate: ${CHECKS.length} checks, ${report.errors.length} error(s), ${report.warnings.length} warning(s)`
);
process.exitCode = report.errors.length > 0 ? 1 : 0;
