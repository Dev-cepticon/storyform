/**
 * Shared helpers for the Foundry-free static checks run by `npm run validate`.
 * Every check receives a Report and the repository root, so unit tests can point
 * the same checks at a small synthetic repo.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/** Foundry serves a system's files under this URL prefix; it maps to the repo root. */
export const SYSTEM_URL_PREFIX = "systems/storyform/";

/** Collects problems found by the checks. Errors fail `validate`; warnings only inform. */
export class Report {
  errors = [];
  warnings = [];
  error(check, message) {
    this.errors.push(`${check}: ${message}`);
  }
  warn(check, message) {
    this.warnings.push(`${check}: ${message}`);
  }
}

/** Reads a text file relative to the repo root. */
export function readText(root, relativePath) {
  return readFileSync(path.join(root, relativePath), "utf8");
}

/** True when a path relative to the repo root exists. */
export function exists(root, relativePath) {
  return existsSync(path.join(root, relativePath));
}

/** Reads and parses a JSON file relative to the repo root. Returns undefined (and reports) on failure. */
export function readJson(report, check, root, relativePath) {
  try {
    return JSON.parse(readText(root, relativePath));
  } catch (error) {
    report.error(check, `${relativePath} is not valid JSON (${error.message})`);
    return undefined;
  }
}

/** Lists files under `relativeDir` (recursively, POSIX separators) whose names end with one of `extensions`. */
export function listFiles(root, relativeDir, extensions) {
  const absoluteDir = path.join(root, relativeDir);
  if (!existsSync(absoluteDir)) return [];
  return readdirSync(absoluteDir, { recursive: true })
    .map((entry) => path.posix.join(relativeDir, entry.split(path.sep).join("/")))
    .filter((entry) => extensions.some((extension) => entry.endsWith(extension)))
    .filter((entry) => statSync(path.join(root, entry)).isFile());
}

/**
 * Returns the lines of a JavaScript source file with comment-only lines blanked out, so
 * commented-out code (e.g. planned NPC parts) is not checked. Line numbers stay correct.
 */
export function codeLines(root, relativePath) {
  return readText(root, relativePath)
    .split("\n")
    .map((line) => (/^\s*(\/\/|\*|\/\*)/.test(line) ? "" : line));
}

/**
 * Returns the lines of a Handlebars template with `{{!-- … --}}` and `{{! … }}` comments
 * blanked out (keeping line breaks), so commented-out markup is not checked.
 */
export function templateLines(root, relativePath) {
  const withoutComments = readText(root, relativePath)
    .replace(/\{\{!--[\s\S]*?--\}\}/g, (comment) => comment.replace(/[^\n]/g, " "))
    .replace(/\{\{![\s\S]*?\}\}/g, (comment) => comment.replace(/[^\n]/g, " "));
  return withoutComments.split("\n");
}

/** Converts a "systems/storyform/…" URL to a repo-relative path, or returns undefined. */
export function systemUrlToPath(url) {
  return url.startsWith(SYSTEM_URL_PREFIX) ? url.slice(SYSTEM_URL_PREFIX.length) : undefined;
}

/** "firstAid" → "FirstAid". Mirrors the helper in module/config.mjs that builds i18n keys. */
export const pascal = (key) => key.charAt(0).toUpperCase() + key.slice(1);
