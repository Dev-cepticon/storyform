/**
 * i18n coverage both ways:
 * - every key the code or templates use exists in lang/en.json (error);
 * - every key built dynamically (`STORYFORM.Skill${…}`) has an allowlisted prefix, and all
 *   of its expansions exist (error);
 * - every key in lang/en.json is used somewhere, or allowlisted (one warning listing them, so
 *   a stale key never blocks a release but stays visible);
 * - every document type in system.json has its `TYPES.<Document>.<type>` label (error).
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { codeLines, listFiles, pascal, readJson, templateLines } from "./lib.mjs";

/** The language file every key must exist in. */
const LANGUAGE_FILE = "lang/en.json";

/** The allowlist for dynamic prefixes and intentionally unused keys. */
const ALLOWLIST_FILE = "tools/checks/i18n-allowlist.json";

/** A quoted literal key: "STORYFORM.Foo", 'TYPES.Item.weapon', `STORYFORM.Bar`. */
const LITERAL_KEY = /(["'`])((?:STORYFORM|TYPES)\.[A-Za-z0-9_.]*[A-Za-z0-9_])\1/g;

/** The fixed start of a key built in a template literal: `STORYFORM.Skill${…}`. */
const DYNAMIC_PREFIX = /`(STORYFORM\.[A-Za-z0-9_.]*)\$\{/g;

/** Scans code and templates; returns literal uses and dynamic prefixes with locations. */
function scanUses(root) {
  const literals = new Map();
  const prefixes = new Map();
  const remember = (map, key, location) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(location);
  };
  const scripts = [...listFiles(root, "module", [".mjs"]), "storyform.mjs"];
  const templates = listFiles(root, "templates", [".hbs"]);
  const sources = [
    ...scripts.map((file) => [file, codeLines(root, file)]),
    ...templates.map((file) => [file, templateLines(root, file)])
  ];
  for (const [file, lines] of sources) {
    lines.forEach((line, index) => {
      const location = `${file}:${index + 1}`;
      for (const match of line.matchAll(LITERAL_KEY)) remember(literals, match[2], location);
      for (const match of line.matchAll(DYNAMIC_PREFIX)) remember(prefixes, match[1], location);
    });
  }
  return { literals, prefixes };
}

/** Key-list modules the allowlist's dynamic prefixes may name exports from. */
const KEY_LIST_MODULES = Object.freeze(["module/constants.mjs", "module/registry/index.mjs"]);

/** Every export of the key-list modules (constants and registry), merged by name. */
async function loadConstants(root) {
  const modules = await Promise.all(
    KEY_LIST_MODULES.map((file) => import(pathToFileURL(path.join(root, file)).href))
  );
  return Object.assign({}, ...modules);
}

/** The i18n check described at the top of this file. */
export async function checkI18n(report, root) {
  const check = "i18n";
  const language = readJson(report, check, root, LANGUAGE_FILE);
  const allowlist = readJson(report, check, root, ALLOWLIST_FILE);
  const manifest = readJson(report, check, root, "system.json");
  if (!language || !allowlist || !manifest) return;
  const defined = new Set(Object.keys(language));
  const used = new Set();
  const { literals, prefixes } = scanUses(root);

  for (const [key, locations] of literals) {
    used.add(key);
    if (!defined.has(key))
      report.error(check, `${locations[0]} uses "${key}", which is not in ${LANGUAGE_FILE}`);
  }

  const constants = await loadConstants(root);
  for (const [prefix, locations] of prefixes) {
    const source = allowlist.dynamicPrefixes?.[prefix];
    if (!source) {
      report.error(
        check,
        `${locations[0]} builds keys from "${prefix}\${…}"; add the prefix to ${ALLOWLIST_FILE}`
      );
      continue;
    }
    if (!Array.isArray(constants[source])) {
      report.error(
        check,
        `${ALLOWLIST_FILE}: "${prefix}" names ${source}, which constants.mjs and the registry don't export as a list`
      );
      continue;
    }
    for (const suffix of constants[source]) {
      const key = `${prefix}${pascal(suffix)}`;
      used.add(key);
      if (!defined.has(key))
        report.error(check, `${locations[0]} builds "${key}", which is not in ${LANGUAGE_FILE}`);
    }
  }

  for (const [documentName, types] of Object.entries(manifest.documentTypes ?? {})) {
    for (const type of Object.keys(types)) {
      const key = `TYPES.${documentName}.${type}`;
      used.add(key);
      if (!defined.has(key))
        report.error(
          check,
          `system.json declares ${documentName} "${type}" but ${LANGUAGE_FILE} has no "${key}"`
        );
    }
  }

  const unused = [...defined].filter(
    (key) => !used.has(key) && !(key in (allowlist.unusedAllowed ?? {}))
  );
  if (unused.length > 0) {
    report.warn(
      check,
      `${unused.length} key(s) in ${LANGUAGE_FILE} are never used: ${unused.join(", ")}`
    );
  }
}
