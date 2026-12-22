/** The static checks run by `npm run validate`, in report order. Each takes (report, root). */
import { checkI18n } from "./i18n.mjs";
import { checkMacroSyntax } from "./macros.mjs";
import { checkDocumentTypes, checkManifest, checkManifestPaths } from "./manifest.mjs";
import { checkActions, checkFieldNames } from "./sheets.mjs";
import { checkTemplatePaths } from "./templates.mjs";

export { Report } from "./lib.mjs";

export const CHECKS = Object.freeze([
  checkManifest,
  checkManifestPaths,
  checkDocumentTypes,
  checkTemplatePaths,
  checkI18n,
  checkActions,
  checkFieldNames,
  checkMacroSyntax
]);

/**
 * Runs every check against a repo and returns the report.
 * @param {string} root  Absolute path of the repo to check.
 * @param {import("./lib.mjs").Report} report
 */
export async function runChecks(root, report) {
  for (const runCheck of CHECKS) await runCheck(report, root);
  return report;
}
