/**
 * Reads the system's wiring from source, without running Foundry:
 * which data model and which sheet class serve each document type, which
 * templates each sheet renders, and which `actions` each sheet declares.
 */
import path from "node:path";
import { codeLines, exists, systemUrlToPath, templateLines } from "./lib.mjs";

/** The ESM entry point that registers data models and sheets. */
export const ENTRY_FILE = "storyform.mjs";

/** Maps every `import Name from "./relative.mjs"` in `source` to a repo-relative path. */
function importMap(source, fromFile) {
  const imports = new Map();
  for (const match of source.matchAll(/import\s+(\w+)\s+from\s+["'](\.{1,2}\/[^"']+)["']/g)) {
    imports.set(
      match[1],
      path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), match[2]))
    );
  }
  return imports;
}

/**
 * Data models and sheets registered in the entry file.
 * @returns {{dataModels: Record<"Actor"|"Item", Record<string,string>>, sheets: {type: string, file: string}[]}}
 *   dataModels maps document type → model file; sheets lists each registered sheet's type and file.
 */
export function readRegistrations(root) {
  const source = codeLines(root, ENTRY_FILE).join("\n");
  const imports = importMap(source, ENTRY_FILE);
  const dataModels = { Actor: {}, Item: {} };
  for (const match of source.matchAll(/CONFIG\.(Actor|Item)\.dataModels\s*=\s*\{([^}]*)\}/g)) {
    for (const pair of match[2].matchAll(/(\w+)\s*:\s*(\w+)/g)) {
      dataModels[match[1]][pair[1]] = imports.get(pair[2]);
    }
  }
  const sheets = [];
  for (const match of source.matchAll(/\[\s*(\w+)\s*,\s*"(\w+)"\s*,\s*"[^"]*"\s*\]/g)) {
    if (imports.has(match[1])) sheets.push({ type: match[2], file: imports.get(match[1]) });
  }
  return { dataModels, sheets };
}

/** Returns the body of the first `{ … }` block that follows `opener` in `source`, or "". */
function braceBlockAfter(source, opener) {
  const start = source.search(opener);
  if (start < 0) return "";
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < source.length; index++) {
    if (source[index] === "{") depth++;
    if (source[index] === "}" && --depth === 0) return source.slice(open + 1, index);
  }
  return "";
}

/** A sheet file and its ancestors that live in this repo (closest first). */
export function sheetChain(root, sheetFile) {
  const chain = [];
  let current = sheetFile;
  while (current && exists(root, current) && !chain.includes(current)) {
    chain.push(current);
    const source = codeLines(root, current).join("\n");
    const parent = source.match(/class\s+\w+\s+extends\s+(\w+)/)?.[1];
    current = parent ? importMap(source, current).get(parent) : undefined;
  }
  return chain;
}

/** Action names declared in `DEFAULT_OPTIONS.actions` across a sheet's chain. */
export function declaredActions(root, sheetFile) {
  const actions = new Set();
  for (const file of sheetChain(root, sheetFile)) {
    const block = braceBlockAfter(codeLines(root, file).join("\n"), /\bactions\s*:\s*\{/).replace(
      /\/\/.*$/gm,
      ""
    );
    for (const match of block.matchAll(/(?:^|[,{\s])(\w+)\s*:/g)) actions.add(match[1]);
  }
  return actions;
}

/** Template URLs quoted in a JS file, as repo-relative paths. */
function templatesInScript(root, file) {
  const found = new Set();
  for (const line of codeLines(root, file)) {
    for (const match of line.matchAll(/["'`](systems\/storyform\/[^"'`]+\.hbs)["'`]/g)) {
      found.add(systemUrlToPath(match[1]));
    }
  }
  return found;
}

/** Static partials (`{{> "systems/storyform/…"}}`) referenced by a template. */
export function partialsOf(root, templateFile) {
  const found = new Set();
  for (const line of templateLines(root, templateFile)) {
    for (const match of line.matchAll(/\{\{>\s*["']?(systems\/storyform\/[^"'\s}]+\.hbs)/g)) {
      found.add(systemUrlToPath(match[1]));
    }
  }
  return found;
}

/** Every template a sheet can render: those named in its chain, plus their partials, recursively. */
export function sheetTemplates(root, sheetFile) {
  const pending = sheetChain(root, sheetFile).flatMap((file) => [...templatesInScript(root, file)]);
  const seen = new Set();
  while (pending.length > 0) {
    const template = pending.pop();
    if (seen.has(template) || !exists(root, template)) continue;
    seen.add(template);
    pending.push(...partialsOf(root, template));
  }
  return seen;
}
