/** Checks on system.json and on how its document types are wired in the entry file. */
import { exists, readJson, SYSTEM_URL_PREFIX } from "./lib.mjs";
import { readRegistrations } from "./system-map.mjs";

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

/** system.json parses, has the required fields, a plain version and the id the code expects. */
export function checkManifest(report, root) {
  const check = "manifest";
  const manifest = readJson(report, check, root, "system.json");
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
  const { minimum, verified, maximum } = manifest.compatibility ?? {};
  if (minimum === undefined || verified === undefined) {
    report.error(check, "compatibility needs both minimum and verified");
  } else if (Number.parseFloat(verified) < Number.parseFloat(minimum)) {
    report.error(check, `compatibility.verified (${verified}) is below minimum (${minimum})`);
  }
  if (
    maximum !== undefined &&
    Number.parseFloat(maximum) < Number.parseFloat(verified ?? minimum)
  ) {
    report.error(check, `compatibility.maximum (${maximum}) is below verified/minimum`);
  }
}

/** Every file the manifest points at (esmodules, styles, languages, packs) exists. */
export function checkManifestPaths(report, root) {
  const check = "manifest-paths";
  const manifest = readJson(report, check, root, "system.json");
  if (!manifest) return;
  const referencedPaths = [
    ...(manifest.esmodules ?? []),
    ...(manifest.styles ?? []),
    ...(manifest.languages ?? []).map((language) => language.path),
    ...(manifest.packs ?? []).map((pack) => pack.path)
  ];
  for (const referencedPath of referencedPaths) {
    if (!exists(root, referencedPath)) {
      report.error(check, `system.json references "${referencedPath}", which does not exist`);
    }
  }
  for (const language of manifest.languages ?? []) {
    readJson(report, check, root, language.path);
  }
}

/**
 * Every document type in system.json has a data model and a sheet registered in the entry
 * file, and nothing is registered for a type the manifest doesn't declare.
 */
export function checkDocumentTypes(report, root) {
  const check = "document-types";
  const manifest = readJson(report, check, root, "system.json");
  if (!manifest) return;
  const { dataModels, sheets } = readRegistrations(root);
  const sheetTypes = new Set(sheets.map((sheet) => sheet.type));
  for (const documentName of ["Actor", "Item"]) {
    const declared = Object.keys(manifest.documentTypes?.[documentName] ?? {});
    for (const type of declared) {
      if (!dataModels[documentName][type])
        report.error(check, `${documentName} type "${type}" has no data model`);
      if (!sheetTypes.has(type))
        report.error(check, `${documentName} type "${type}" has no registered sheet`);
    }
    for (const type of Object.keys(dataModels[documentName])) {
      if (!declared.includes(type)) {
        report.error(
          check,
          `data model registered for "${type}", which system.json doesn't declare`
        );
      }
    }
  }
}
