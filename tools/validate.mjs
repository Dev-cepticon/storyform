// Foundry-free static checks for the system's wiring (REL-10, S1-02). Exits 1 if any check fails.
// Usage: npm run validate
// The checks live in tools/checks/ (one file per area, listed in tools/checks/index.mjs).
// To add a check: write a function (report, root) that calls report.error()/report.warn(),
// then add it to CHECKS in tools/checks/index.mjs.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CHECKS, Report, runChecks } from "./checks/index.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const report = await runChecks(repoRoot, new Report());

for (const warning of report.warnings) console.warn(`warn  ${warning}`);
for (const error of report.errors) console.error(`error ${error}`);
console.log(
  `validate: ${CHECKS.length} checks, ${report.errors.length} error(s), ${report.warnings.length} warning(s)`
);
process.exitCode = report.errors.length > 0 ? 1 : 0;
