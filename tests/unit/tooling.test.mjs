// Placeholder so `npm test` has something to run until the rules unit tests arrive (E05, Sprint 1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("system.json is valid JSON with a plain MAJOR.MINOR.PATCH version", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../system.json", import.meta.url), "utf8"));
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
});
