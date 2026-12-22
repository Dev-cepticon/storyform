/** Checks that every template the code or templates reference exists. */
import { codeLines, exists, listFiles, SYSTEM_URL_PREFIX, templateLines } from "./lib.mjs";

/** Every "systems/storyform/…" template path in code and every {{> "…"}} partial exists. */
export function checkTemplatePaths(report, root) {
  const check = "template-paths";
  const pathPattern = new RegExp(`["'\`](${SYSTEM_URL_PREFIX}[^"'\`]+\\.hbs)["'\`]`, "g");
  const scripts = [...listFiles(root, "module", [".mjs"]), "storyform.mjs"];
  const templates = listFiles(root, "templates", [".hbs"]);
  const sources = [
    ...scripts.map((file) => [file, codeLines(root, file)]),
    ...templates.map((file) => [file, templateLines(root, file)])
  ];
  for (const [sourceFile, lines] of sources) {
    lines.forEach((line, index) => {
      for (const match of line.matchAll(pathPattern)) {
        const relativeTarget = match[1].slice(SYSTEM_URL_PREFIX.length);
        if (!exists(root, relativeTarget)) {
          report.error(check, `${sourceFile}:${index + 1} references missing template ${match[1]}`);
        }
      }
    });
  }
}
