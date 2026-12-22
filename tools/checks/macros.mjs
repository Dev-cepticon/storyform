/**
 * Syntax check for the scripts the PO pastes into Foundry: GM macros (tools/macros/),
 * test fixtures (tests/fixtures/*.js) and console probes (tests/probe/). Each must parse as
 * the body of an async function, which is how Foundry runs a script macro and how the
 * console accepts a pasted block. This catches syntax errors only. The stubbed-`game`
 * harness (DoD 9) is what catches wrong API paths.
 */
import { listFiles, readText } from "./lib.mjs";

/** Folders whose .js files are pasted or run by the PO. */
export const PO_SCRIPT_FOLDERS = Object.freeze(["tools/macros", "tests/fixtures", "tests/probe"]);

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

/** Every PO script parses as an async function body. */
export function checkMacroSyntax(report, root) {
  const check = "macro-syntax";
  for (const folder of PO_SCRIPT_FOLDERS) {
    for (const file of listFiles(root, folder, [".js"])) {
      try {
        new AsyncFunction(readText(root, file));
      } catch (error) {
        report.error(check, `${file} doesn't parse as a macro body: ${error.message}`);
      }
    }
  }
}
