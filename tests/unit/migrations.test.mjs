// Unit tests for the migration framework (S1-06, E07): the pure oncePerturn → oncePerRound step
// and the world planner. Runs on every world fixture listed below that exists.
//
// Fixtures: `world-0.2.5-min.json` is a small hand-made world. Jordan's scrubbed 0.2.5 world
// export goes in tests/fixtures/ as `world-0.2.5-scrubbed.json` (game.data shape: items, actors,
// scenes); the generic tests below pick it up automatically.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  CURRENT_KEY,
  LEGACY_KEY,
  migrateOriginSystemSource,
  planItemUpdate
} from "../../module/migrations/once-per-round.mjs";
import {
  CURRENT_SCHEMA_VERSION,
  MIGRATION_STEPS,
  applyItemUpdate,
  countWrites,
  isMigrationConfirmed,
  migrationDecision,
  pendingSteps,
  planWorldStep
} from "../../module/migrations/plan.mjs";

const FIXTURE_NAMES = ["world-0.2.5-min.json", "world-0.2.5-scrubbed.json"];

/** Load a fixture by name, or undefined if it isn't there. */
function loadFixture(name) {
  const url = new URL(`../fixtures/${name}`, import.meta.url);
  return existsSync(url) ? JSON.parse(readFileSync(url, "utf8")) : undefined;
}

/** Apply a planned step to a world copy, the way the database would. */
function applyPlan(world, plan) {
  const byId = (list, id) => list.find((entry) => entry._id === id);
  for (const update of plan.items) applyItemUpdate(byId(world.items, update._id), update);
  for (const { actorId, updates } of plan.actors) {
    const actor = byId(world.actors, actorId);
    for (const update of updates) applyItemUpdate(byId(actor.items, update._id), update);
  }
  for (const { sceneId, tokenId, updates } of plan.tokens) {
    const token = byId(byId(world.scenes, sceneId).tokens, tokenId);
    for (const update of updates) applyItemUpdate(byId(token.delta.items, update._id), update);
  }
  return world;
}

/** Every item source in a world: world items, actor items and token-delta items. */
function allItemSources(world) {
  const tokens = (world.scenes ?? []).flatMap((scene) => scene.tokens ?? []);
  return [
    ...(world.items ?? []),
    ...(world.actors ?? []).flatMap((actor) => actor.items ?? []),
    ...tokens.filter((token) => !token.actorLink).flatMap((token) => token.delta?.items ?? [])
  ];
}

const step = MIGRATION_STEPS.find((entry) => entry.id === "oncePerRound");

// ── Registry ───────────────────────────────────────────────────────
test("the registry is ordered and the current version is the last step's", () => {
  const versions = MIGRATION_STEPS.map((entry) => entry.version);
  assert.deepEqual(
    versions,
    [...versions].sort((a, b) => a - b)
  );
  assert.equal(CURRENT_SCHEMA_VERSION, 1);
});

test("when the world is at version 0, then step 1 is pending; at the current version, none are", () => {
  assert.deepEqual(
    pendingSteps(0).map((entry) => entry.id),
    ["oncePerRound"]
  );
  assert.deepEqual(pendingSteps(CURRENT_SCHEMA_VERSION), []);
});

// ── GM confirmation (the runner never migrates without "Update now") ─
test("when the world is behind, then the GM is prompted; when current, nothing; when newer, warn", () => {
  assert.equal(migrationDecision(0, { currentVersion: 1 }), "prompt");
  assert.equal(migrationDecision(1, { currentVersion: 1 }), "none");
  assert.equal(migrationDecision(2, { currentVersion: 1 }), "newer");
  assert.equal(migrationDecision(undefined, { currentVersion: 1 }), "prompt");
});

test("when a behind world has no actors or items, then the version is stamped without asking", () => {
  assert.equal(migrationDecision(0, { currentVersion: 1, isEmptyWorld: true }), "stamp");
  assert.equal(migrationDecision(2, { currentVersion: 1, isEmptyWorld: true }), "newer");
});

test("when the GM picks Update now, then the migration is confirmed", () => {
  assert.equal(isMigrationConfirmed("update"), true);
});

test("when the GM picks Not now or closes the dialog, then nothing is migrated", () => {
  // DialogV2.wait resolves a callback-less button to its action string and a closed window to null.
  for (const result of ["later", null, undefined, "", "Update", true, { action: "update" }]) {
    assert.equal(isMigrationConfirmed(result), false, String(result));
  }
});

// ── Read-time migrateData helper ───────────────────────────────────
test("when a source has the legacy key, then migrateData moves its entries and drops the key", () => {
  const source = { [LEGACY_KEY]: [{ name: "A", cost: 0, description: "" }] };
  migrateOriginSystemSource(source);
  assert.deepEqual(source, { [CURRENT_KEY]: [{ name: "A", cost: 0, description: "" }] });
});

test("when a source has both keys and the new one has entries, then the new entries win", () => {
  const source = { [LEGACY_KEY]: [{ name: "Old" }], [CURRENT_KEY]: [{ name: "New" }] };
  assert.deepEqual(migrateOriginSystemSource(source), { [CURRENT_KEY]: [{ name: "New" }] });
});

test("when a source has no legacy key (or is a partial update), then migrateData leaves it alone", () => {
  const source = { [CURRENT_KEY]: [], role: "x" };
  assert.deepEqual(migrateOriginSystemSource(structuredClone(source)), source);
  assert.deepEqual(migrateOriginSystemSource({ role: "y" }), { role: "y" });
  assert.equal(migrateOriginSystemSource(undefined), undefined);
});

// ── planItemUpdate ─────────────────────────────────────────────────
test("when an origin item has the legacy key, then the update sets the new key and deletes the old", () => {
  const plan = planItemUpdate({
    _id: "x",
    type: "class",
    system: { [LEGACY_KEY]: [{ name: "A" }] }
  });
  assert.deepEqual(plan, {
    update: {
      _id: "x",
      [`system.${CURRENT_KEY}`]: [{ name: "A" }],
      [`system.-=${LEGACY_KEY}`]: null
    },
    entries: 1
  });
});

test("when an item is not an origin, then no update is planned", () => {
  assert.equal(planItemUpdate({ _id: "w", type: "weapon", system: { [LEGACY_KEY]: [] } }), null);
  assert.equal(planItemUpdate(undefined), null);
});

test("M1: when an origin source no longer shows the legacy key, then it is still written with the deletion", () => {
  // Foundry runs migrateData() on the source in place, so loaded documents look migrated even
  // when the database still holds oncePerturn. The write must not depend on seeing the old key.
  assert.deepEqual(
    planItemUpdate({ _id: "r", type: "race", system: { [CURRENT_KEY]: [{ name: "A" }] } }).update,
    { _id: "r", [`system.${CURRENT_KEY}`]: [{ name: "A" }], [`system.-=${LEGACY_KEY}`]: null }
  );
  assert.deepEqual(planItemUpdate({ _id: "n", type: "race" }).update, {
    _id: "n",
    [`system.${CURRENT_KEY}`]: [],
    [`system.-=${LEGACY_KEY}`]: null
  });
});

test("when the update is planned, then it does not share arrays with the source", () => {
  const source = { _id: "x", type: "race", system: { [LEGACY_KEY]: [{ name: "A" }] } };
  const { update } = planItemUpdate(source);
  update[`system.${CURRENT_KEY}`][0].name = "changed";
  assert.equal(source.system[LEGACY_KEY][0].name, "A");
});

// ── World plan on the minimal fixture ──────────────────────────────
test("on the minimal 0.2.5 world, the plan covers world items, actor items and unlinked tokens", () => {
  const world = loadFixture("world-0.2.5-min.json");
  const plan = planWorldStep(step, world);
  assert.deepEqual(
    plan.items.map((update) => update._id),
    ["wClass000000001", "wBackground0001", "wRace0000000001", "wRaceNew0000001"]
  );
  assert.equal(plan.itemEntries, 4);
  assert.deepEqual(
    plan.actors.map((entry) => [entry.actorId, entry.updates.length]),
    [["aCharacter00001", 1]]
  );
  assert.deepEqual(
    plan.tokens.map((entry) => entry.tokenId),
    ["tUnlinked000001"]
  );
  assert.equal(plan.entries, 6);
  assert.equal(countWrites(plan), 6);
});

test("on the minimal 0.2.5 world, the weapon's unrelated field and the migrated race are untouched", () => {
  const world = applyPlan(
    loadFixture("world-0.2.5-min.json"),
    planWorldStep(step, loadFixture("world-0.2.5-min.json"))
  );
  const weapon = world.items.find((item) => item._id === "wWeapon00000001");
  assert.equal(weapon.system[LEGACY_KEY], "not an origin, must be ignored");
  const race = world.items.find((item) => item._id === "wRaceNew0000001");
  assert.deepEqual(race.system[CURRENT_KEY], [{ name: "Kept", cost: 0, description: "" }]);
});

// ── Generic checks on every fixture present ────────────────────────
/** A copy of a world whose origin sources went through migrateData(), as Foundry holds them in memory. */
function asLoadedInMemory(world) {
  const copy = structuredClone(world);
  for (const item of allItemSources(copy)) {
    if (["race", "class", "background"].includes(item.type)) migrateOriginSystemSource(item.system);
  }
  return copy;
}

for (const name of FIXTURE_NAMES) {
  const original = loadFixture(name);
  if (!original) continue;
  const isOrigin = (item) => ["race", "class", "background"].includes(item.type);
  const entryCounts = (world) =>
    allItemSources(world)
      .filter(isOrigin)
      .map((item) => (item.system?.[CURRENT_KEY] ?? item.system?.[LEGACY_KEY] ?? []).length);

  test(`${name}: M1: planning from in-memory (already migrated) sources cleans the stored data`, () => {
    const stored = structuredClone(original);
    const world = applyPlan(stored, planWorldStep(step, asLoadedInMemory(original)));
    for (const item of allItemSources(world).filter(isOrigin)) {
      assert.equal(LEGACY_KEY in (item.system ?? {}), false, item.name);
      assert.ok(Array.isArray(item.system[CURRENT_KEY]), item.name);
    }
  });

  test(`${name}: after the migration no once-per-round entry is lost`, () => {
    const world = applyPlan(
      structuredClone(original),
      planWorldStep(step, asLoadedInMemory(original))
    );
    assert.deepEqual(entryCounts(world), entryCounts(asLoadedInMemory(original)));
  });

  test(`${name}: a second run changes no data (idempotent)`, () => {
    const once = applyPlan(structuredClone(original), planWorldStep(step, original));
    const twice = applyPlan(structuredClone(once), planWorldStep(step, once));
    assert.deepEqual(twice, once);
  });
}
