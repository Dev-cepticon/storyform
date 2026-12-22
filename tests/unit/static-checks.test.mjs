// Unit tests for the static checks (tools/checks/, S1-02). Each test copies the parts of the
// repo the checks read into a temp folder, breaks one thing, and asserts the check reports it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Report, runChecks } from "../../tools/checks/index.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** What the checks read; copied into each temp repo. */
const COPIED_PATHS = [
  "system.json",
  "storyform.mjs",
  "storyform.css",
  "module",
  "templates",
  "lang",
  "tools/checks"
];

/** Copies the checked parts of the repo to a temp folder, applies `breakIt(root)`, runs all checks. */
async function runOnCopy(breakIt = () => {}) {
  const root = mkdtempSync(path.join(tmpdir(), "sf-static-"));
  try {
    for (const relative of COPIED_PATHS) {
      cpSync(path.join(repoRoot, relative), path.join(root, relative), { recursive: true });
    }
    breakIt(root);
    return await runChecks(root, new Report());
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** Replaces the first occurrence of `search` in a copied file; fails loudly if it isn't there. */
function edit(root, relative, search, replacement) {
  const file = path.join(root, relative);
  const text = readFileSync(file, "utf8");
  assert.ok(text.includes(search), `${relative} no longer contains ${search}`);
  writeFileSync(file, text.replace(search, replacement));
}

/** Appends a line of markup to a copied template. */
function appendToTemplate(root, relative, markup) {
  const file = path.join(root, relative);
  writeFileSync(file, `${readFileSync(file, "utf8")}\n${markup}\n`);
}

const hasError = (report, check, fragment) =>
  report.errors.some((error) => error.startsWith(`${check}:`) && error.includes(fragment));

test("the current repo passes every static check", async () => {
  const report = await runChecks(repoRoot, new Report());
  assert.deepEqual(report.errors, []);
});

test("i18n: a literal key missing from en.json is an error", async () => {
  const report = await runOnCopy((root) =>
    appendToTemplate(root, "templates/items/derp-sheet.hbs", '{{localize "STORYFORM.QA.NotAKey"}}')
  );
  assert.ok(hasError(report, "i18n", '"STORYFORM.QA.NotAKey"'));
});

test("i18n: a dynamic key prefix that isn't allowlisted is an error", async () => {
  const report = await runOnCopy((root) =>
    writeFileSync(
      path.join(root, "module/qa-dynamic.mjs"),
      "export const k = (x) => `STORYFORM.QaPrefix${x}`;\n"
    )
  );
  assert.ok(hasError(report, "i18n", '"STORYFORM.QaPrefix${…}"'));
});

test("i18n: an allowlisted prefix whose expansion is missing from en.json is an error", async () => {
  const report = await runOnCopy((root) => {
    const file = path.join(root, "lang/en.json");
    const language = JSON.parse(readFileSync(file, "utf8"));
    delete language["STORYFORM.SkillFirstAid"];
    writeFileSync(file, JSON.stringify(language, null, 2));
  });
  assert.ok(hasError(report, "i18n", '"STORYFORM.SkillFirstAid"'));
});

test("i18n: a document type without its TYPES label is an error", async () => {
  const report = await runOnCopy((root) => {
    const file = path.join(root, "lang/en.json");
    const language = JSON.parse(readFileSync(file, "utf8"));
    delete language["TYPES.Item.derp"];
    writeFileSync(file, JSON.stringify(language, null, 2));
  });
  assert.ok(hasError(report, "i18n", "TYPES.Item.derp"));
});

test("i18n: an unused key is a warning, not an error", async () => {
  const report = await runOnCopy((root) => {
    const file = path.join(root, "lang/en.json");
    const language = JSON.parse(readFileSync(file, "utf8"));
    language["STORYFORM.QA.Unused"] = "Unused";
    writeFileSync(file, JSON.stringify(language, null, 2));
  });
  assert.deepEqual(report.errors, []);
  assert.ok(report.warnings.some((warning) => warning.includes("STORYFORM.QA.Unused")));
});

test("data-action: an action with no handler on the sheet is an error", async () => {
  const report = await runOnCopy((root) =>
    appendToTemplate(
      root,
      "templates/items/weapon-sheet.hbs",
      '<button type="button" data-action="qaMissing">x</button>'
    )
  );
  assert.ok(hasError(report, "data-action", 'data-action="qaMissing"'));
});

test("data-action: a shared partial is checked against every sheet that renders it", async () => {
  // addModifier is handled by the race (base) sheet but not by the class sheet.
  const report = await runOnCopy((root) =>
    appendToTemplate(
      root,
      "templates/items/parts/origins/origin-actions.hbs",
      '<button type="button" data-action="addModifier">x</button>'
    )
  );
  assert.ok(hasError(report, "data-action", "item-class-sheet.mjs"));
  assert.ok(!hasError(report, "data-action", "item-race-sheet.mjs"));
});

test("data-action: core actions (editImage) and Handlebars-built values are accepted", async () => {
  const report = await runOnCopy((root) =>
    appendToTemplate(
      root,
      "templates/items/derp-sheet.hbs",
      '<img data-action="editImage" data-edit="img"><a data-action="{{actionName}}">x</a>'
    )
  );
  assert.deepEqual(report.errors, []);
});

test("data-action: commented-out markup is ignored", async () => {
  const report = await runOnCopy((root) =>
    appendToTemplate(
      root,
      "templates/items/derp-sheet.hbs",
      '{{!-- <a data-action="qaCommented">x</a> --}}'
    )
  );
  assert.deepEqual(report.errors, []);
});

test("field-names: a name that isn't in the schema is an error", async () => {
  const report = await runOnCopy((root) =>
    appendToTemplate(
      root,
      "templates/items/armor-sheet.hbs",
      '<input type="text" name="system.qaMissing">'
    )
  );
  assert.ok(hasError(report, "field-names", 'name="system.qaMissing"'));
});

test("field-names: array indexes and Handlebars segments resolve through ArrayField and SchemaField", async () => {
  const report = await runOnCopy((root) =>
    appendToTemplate(
      root,
      "templates/items/weapon-sheet.hbs",
      '<input name="system.properties.0.name"><input name="system.properties.{{@index}}.description">'
    )
  );
  assert.deepEqual(report.errors, []);
});

test("field-names: a path into a leaf field is an error", async () => {
  const report = await runOnCopy((root) =>
    appendToTemplate(
      root,
      "templates/items/weapon-sheet.hbs",
      '<input name="system.damage.formula">'
    )
  );
  assert.ok(hasError(report, "field-names", 'name="system.damage.formula"'));
});

test("template-paths: a missing template is an error", async () => {
  const report = await runOnCopy((root) =>
    appendToTemplate(
      root,
      "templates/items/derp-sheet.hbs",
      '{{> "systems/storyform/templates/qa/missing.hbs"}}'
    )
  );
  assert.ok(hasError(report, "template-paths", "templates/qa/missing.hbs"));
});

test("document-types: a declared type with no data model or sheet is an error", async () => {
  const report = await runOnCopy((root) =>
    edit(root, "system.json", '"derp"', '"derp": {}, "qaGadget"')
  );
  assert.ok(hasError(report, "document-types", 'Item type "qaGadget" has no data model'));
  assert.ok(hasError(report, "document-types", 'Item type "qaGadget" has no registered sheet'));
});

test("manifest: a suffixed version is an error", async () => {
  const report = await runOnCopy((root) => {
    const file = path.join(root, "system.json");
    const manifest = JSON.parse(readFileSync(file, "utf8"));
    manifest.version = `${manifest.version}-beta.1`;
    writeFileSync(file, JSON.stringify(manifest, null, 2));
  });
  assert.ok(hasError(report, "manifest", "is not plain MAJOR.MINOR.PATCH"));
});

test("macro-syntax: a PO macro with a syntax error is an error", async () => {
  const report = await runOnCopy((root) => {
    cpSync(path.join(repoRoot, "tools/macros"), path.join(root, "tools/macros"), {
      recursive: true
    });
    writeFileSync(path.join(root, "tools/macros/qa-broken.js"), "const x = ;\n");
  });
  assert.ok(hasError(report, "macro-syntax", "tools/macros/qa-broken.js"));
});

test("macro-syntax: top-level await and return are valid in a macro body", async () => {
  const report = await runOnCopy((root) => {
    cpSync(path.join(repoRoot, "tools/macros"), path.join(root, "tools/macros"), {
      recursive: true
    });
    writeFileSync(
      path.join(root, "tools/macros/qa-ok.js"),
      "if (!game.user.isGM) return;\nawait Promise.resolve();\n"
    );
  });
  assert.deepEqual(report.errors, []);
});
