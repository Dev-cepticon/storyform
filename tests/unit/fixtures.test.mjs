// Integrity checks for the committed test fixtures (S1-06 support). They keep the synthetic
// 0.2.5 world usable for migration tests and free of personal data or rules text (D-22).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const world = JSON.parse(
  readFileSync(new URL("../fixtures/world-0.2.5-scrubbed.json", import.meta.url), "utf8")
);

/** Longest free text allowed in the fixture: placeholders only, never rules text (D-22). */
const MAX_PLACEHOLDER_LENGTH = 40;

/** Every object with an `_id` anywhere in the fixture. */
function allDocuments(node, found = []) {
  if (Array.isArray(node)) node.forEach((child) => allDocuments(child, found));
  else if (node && typeof node === "object") {
    if ("_id" in node) found.push(node);
    Object.values(node).forEach((child) => allDocuments(child, found));
  }
  return found;
}

/** Item sources in the world: world items, actor items and unlinked token-delta items. */
function allItems() {
  const tokens = world.scenes.flatMap((scene) => scene.tokens);
  return [
    ...world.items,
    ...world.actors.flatMap((actor) => actor.items),
    ...tokens.filter((token) => !token.actorLink).flatMap((token) => token.delta?.items ?? [])
  ];
}

test("scrubbed world: every _id is unique and 16 characters long", () => {
  const ids = allDocuments(world).map((document) => document._id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[A-Za-z0-9]{16}$/);
});

test("scrubbed world: every top-level document was saved by system 0.2.5", () => {
  for (const document of [...world.items, ...world.actors, ...world.scenes]) {
    assert.equal(document._stats.systemVersion, "0.2.5", document.name);
  }
});

test("scrubbed world: names are QA placeholders and users are synthetic", () => {
  const names = allDocuments(world)
    .map((document) => document.name)
    .filter(Boolean);
  for (const name of names) assert.match(name, /^QA /, name);
  const userIds = new Set(
    [...world.items, ...world.actors].flatMap((document) => Object.keys(document.ownership))
  );
  assert.deepEqual([...userIds].sort(), ["default", "uQaGamemaster01", "uQaPlayer000001"]);
});

test("scrubbed world: free text is short placeholder text (no rules text, D-22)", () => {
  const textFields =
    /"(?:description|biography|role|roleplaying|bonusCondition|personality)":\s*"([^"]*)"/g;
  for (const match of JSON.stringify(world).matchAll(textFields)) {
    assert.ok(match[1].length <= MAX_PLACEHOLDER_LENGTH, `long text: ${match[1]}`);
  }
});

test("scrubbed world: the oncePerturn edge cases the S1-06 tests rely on are present", () => {
  const legacy = allItems().filter((item) => Array.isArray(item.system?.oncePerturn));
  assert.equal(legacy.length, 12);
  assert.equal(
    legacy.reduce((sum, item) => sum + item.system.oncePerturn.length, 0),
    13
  );
  assert.ok(world.items.some((item) => item.type === "class" && !("oncePerturn" in item.system)));
  const tokens = world.scenes.flatMap((scene) => scene.tokens);
  assert.ok(tokens.some((token) => !token.actorLink && token.delta?.items?.length > 0));
  assert.ok(tokens.some((token) => token.actorLink));
  assert.ok(tokens.some((token) => !token.actorLink && token.delta === null));
});
