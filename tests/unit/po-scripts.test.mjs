// PO-session readiness (DoD 9): the macros and console snippets the PO runs are executed in
// Node against the stubbed-game harness (tests/harness/). A pass means "no rule violations and
// no runtime error against a fake world", not "correct in Foundry".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createFakeEnvironment, runWithFakeGlobals } from "../harness/fake-foundry.mjs";
import { extractSnippets, snippetRuleViolations } from "../harness/snippets.mjs";
import { checkScript, seededEnvironment } from "../harness/check-script.mjs";

const read = (relative) => readFileSync(new URL(`../../${relative}`, import.meta.url), "utf8");
const FIXTURE = read("tests/fixtures/s0-fixture.js");
const NPC_MACRO = read("tools/macros/fix-npc-herodice-0.2.6.js");

// ── The harness itself ─────────────────────────────────────────────
test("harness: the Sprint 0 fixture bug (Item.collection) is caught as a TypeError", async () => {
  const env = createFakeEnvironment();
  const { error } = await runWithFakeGlobals(env, "Item.collection.filter(() => true);");
  assert.ok(error instanceof TypeError);
  assert.match(error.message, /Item\.collection is not faked/);
});

test("harness: an unknown game property and an undefined variable both fail", async () => {
  const typo = await runWithFakeGlobals(createFakeEnvironment(), "game.actor.getName('x');");
  assert.match(typo.error.message, /game\.actor is not faked/);
  const missing = await runWithFakeGlobals(createFakeEnvironment(), "sfChar.items.size;");
  assert.ok(missing.error instanceof ReferenceError);
});

test("harness: an error inside a .then chain is caught", async () => {
  const { error } = await runWithFakeGlobals(
    createFakeEnvironment(),
    " game.actors.getName('nobody').update({}).then(() => {});"
  );
  assert.ok(error instanceof TypeError);
});

test("harness: an unregistered setting throws, as in Foundry", async () => {
  const { error } = await runWithFakeGlobals(
    createFakeEnvironment(),
    " game.settings.get('storyform', 'nope');"
  );
  assert.match(error.message, /not a registered game setting/);
});

// ── tests/fixtures/s0-fixture.js ───────────────────────────────────
test("fixture macro: creates 9 items and 2 actors, and a second run resets to the same set", async () => {
  const env = createFakeEnvironment();
  assert.equal((await runWithFakeGlobals(env, FIXTURE)).error, null);
  assert.equal(env.collections.Item.size, 9);
  assert.equal(env.collections.Actor.size, 2);
  assert.equal((await runWithFakeGlobals(env, FIXTURE)).error, null);
  assert.equal(env.collections.Item.size, 9);
  assert.equal(env.collections.Actor.size, 2);
  assert.match(env.notifications.at(-1).message, /deleted 11, created 9 items and 2 actors/);
});

test("fixture macro: never deletes a document the user made in the fixture folder", async () => {
  const env = createFakeEnvironment();
  await runWithFakeGlobals(env, FIXTURE);
  const folder = env.collections.Folder.find((entry) => entry.type === "Item");
  await env.classes.Item.create({ name: "User Item", type: "weapon", folder: folder.id });
  await runWithFakeGlobals(env, FIXTURE);
  assert.ok(env.collections.Item.getName("User Item"));
});

test("fixture macro: refuses to run for a player", async () => {
  const env = createFakeEnvironment({ isGM: false });
  assert.equal((await runWithFakeGlobals(env, FIXTURE)).error, null);
  assert.equal(env.collections.Item.size, 0);
  assert.equal(env.notifications[0].level, "error");
});

// ── tools/macros/fix-npc-herodice-0.2.6.js ─────────────────────────
test("NPC Hero Dice macro: fixes world NPCs and unlinked tokens over the cap, keeps a Boss, and is idempotent", async () => {
  const env = createFakeEnvironment();
  const { Actor, Scene } = env.classes;
  const grunt = await Actor.create({
    name: "Grunt",
    type: "npc",
    system: { attributes: { herodice: { value: 5, max: 0 } } }
  });
  await Actor.create({
    name: "Boss",
    type: "npc",
    system: { attributes: { herodice: { value: 2, max: 2 } } }
  });
  const scene = await Scene.create({
    name: "S",
    tokens: [
      {
        name: "Grunt token",
        actorId: grunt.id,
        actorLink: false,
        delta: { system: { attributes: { herodice: { value: 5, max: 0 } } } }
      }
    ]
  });
  await runWithFakeGlobals(env, NPC_MACRO);
  assert.match(
    env.notifications.at(-1).message,
    /fixed Hero Dice on 1 NPC actor\(s\) and 1 unlinked NPC token\(s\)/
  );
  assert.equal(env.collections.Actor.getName("Boss").system.attributes.herodice.value, 2);
  assert.equal(scene.tokens.contents[0].actor.system.attributes.herodice.value, 0);
  await runWithFakeGlobals(env, NPC_MACRO);
  assert.match(env.notifications.at(-1).message, /on 0 NPC actor\(s\) and 0 unlinked/);
});

test("NPC Hero Dice macro: a player is refused", async () => {
  const env = createFakeEnvironment({ isGM: false });
  await runWithFakeGlobals(env, NPC_MACRO);
  assert.equal(env.notifications[0].level, "warn");
});

// ── Snippet rules ──────────────────────────────────────────────────
test("snippet rules: leading space, no top-level await, no saved shortcuts, PowerShell-safe", () => {
  const rules = (code, kind = "console") => snippetRuleViolations({ kind, code });
  assert.deepEqual(rules(" game.settings.get('storyform', 'schemaVersion')"), []);
  assert.match(rules("game.actors.size").join(), /start with a space/);
  assert.match(rules(" await game.actors.getName('x').update({})").join(), /top-level await/);
  assert.match(rules(" sfChar.items.size").join(), /saved shortcut/);
  assert.match(rules("gh issue list --jq '.[]'", "shell").join(), /quoted --jq/);
  assert.match(rules("cd C:\\Users\\me\\Desktop\\x", "shell").join(), /Desktop path/);
});

test("snippet extraction: fenced js blocks and space-led inline code, not ordinary inline code", () => {
  const markdown =
    "Run ` game.actors.size` but not `npm ci`.\n\n```js\n (() => 1)();\n```\n\n```powershell\nnpm ci\n```\n";
  const snippets = extractSnippets(markdown);
  assert.deepEqual(
    snippets.map((snippet) => [snippet.kind, snippet.source]),
    [
      ["console", "inline"],
      ["console", "fenced"],
      ["shell", "fenced"]
    ]
  );
});

test("seeded environment: snippets see the SF-QA fixtures and nothing from earlier snippets", async () => {
  const env = await seededEnvironment();
  const { error } = await runWithFakeGlobals(
    env,
    " console.log(game.actors.getName('SF-QA NPC').name);"
  );
  assert.equal(error, null);
});

// ── Session scripts in this repo pass the gate ─────────────────────
const sessionScripts = readdirSync(new URL("../sessions/", import.meta.url)).filter((name) =>
  /^S\d+_SESSION_\d+\.md$/.test(name)
);
for (const name of sessionScripts) {
  test(`${name}: every snippet passes the snippet rules and runs against the fake world`, async () => {
    const path = new URL(`../sessions/${name}`, import.meta.url);
    if (!existsSync(path)) return;
    const failing = (await checkScript(path)).filter((result) => result.problems.length > 0);
    assert.deepEqual(
      failing.map((result) => `${result.line}: ${result.problems.join("; ")}`),
      []
    );
  });
}
