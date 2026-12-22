/**
 * Checks that tie templates to the sheets that render them:
 * - every `data-action="…"` in a sheet's templates has a handler on that sheet (its
 *   DEFAULT_OPTIONS.actions, its parent's, or a core ApplicationV2 action);
 * - every `name="system.…"` in a sheet's templates is a real path in the schema of each
 *   document type the sheet is registered for.
 */
import { templateLines } from "./lib.mjs";
import { loadSchemas, resolvesInSchema } from "./schema.mjs";
import { declaredActions, readRegistrations, sheetTemplates } from "./system-map.mjs";

/**
 * Actions core Foundry v13 provides on document sheets (ApplicationV2, DocumentSheetV2,
 * ActorSheetV2). `editImage` was confirmed on 13.351 by the S0-03 probe (P3); the rest are
 * from the v13 API. A template may use these without declaring a handler.
 */
export const CORE_SHEET_ACTIONS = Object.freeze([
  "close",
  "tab",
  "toggleControls",
  "configureSheet",
  "copyUuid",
  "editImage",
  "configurePrototypeToken",
  "showPortraitArtwork",
  "showTokenArtwork"
]);

/** Yields `{ value, location }` for each `attribute="…"` in a template, skipping Handlebars-built values. */
function* attributeValues(root, template, attribute) {
  const pattern = new RegExp(`\\b${attribute}="([^"]*)"`, "g");
  const lines = templateLines(root, template);
  for (const [index, line] of lines.entries()) {
    for (const match of line.matchAll(pattern)) {
      yield { value: match[1], location: `${template}:${index + 1}` };
    }
  }
}

/** Sheets registered in the entry file, grouped so each sheet file is checked once with all its types. */
function registeredSheets(root) {
  const byFile = new Map();
  for (const { type, file } of readRegistrations(root).sheets) {
    if (!byFile.has(file)) byFile.set(file, []);
    byFile.get(file).push(type);
  }
  return byFile;
}

/** Every data-action in a sheet's templates has a handler. */
export function checkActions(report, root) {
  const check = "data-action";
  for (const [sheetFile] of registeredSheets(root)) {
    const handled = new Set([...CORE_SHEET_ACTIONS, ...declaredActions(root, sheetFile)]);
    for (const template of sheetTemplates(root, sheetFile)) {
      for (const { value, location } of attributeValues(root, template, "data-action")) {
        if (value.includes("{{")) continue;
        if (!handled.has(value)) {
          report.error(
            check,
            `${location} uses data-action="${value}", but ${sheetFile} has no handler for it`
          );
        }
      }
    }
  }
}

/** Every name="system.…" in a sheet's templates exists in the schema of the sheet's document types. */
export async function checkFieldNames(report, root) {
  const check = "field-names";
  const { dataModels } = readRegistrations(root);
  const modelFiles = { ...dataModels.Actor, ...dataModels.Item };
  const schemas = await loadSchemas(root, modelFiles);
  for (const [sheetFile, types] of registeredSheets(root)) {
    for (const template of sheetTemplates(root, sheetFile)) {
      for (const { value, location } of attributeValues(root, template, "name")) {
        if (!value.startsWith("system.")) continue;
        const segments = value
          .slice("system.".length)
          .split(".")
          .map((segment) => (segment.includes("{{") ? "*" : segment));
        for (const type of types) {
          if (!schemas[type]) continue;
          if (!resolvesInSchema(schemas[type], segments)) {
            report.error(
              check,
              `${location} has name="${value}", which is not a field of the ${type} schema`
            );
          }
        }
      }
    }
  }
}
