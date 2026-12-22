// Unit tests for module/registry (S1-10, schema contract v1 §7–8). Counts and floors come from
// the GM's Guide v0.1.2 property and status tables; the tests guard against silent key drift.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ARMOR_PROPERTIES,
  AUTOMATION_LEVELS,
  CLEAR_METHODS,
  EFFECT_TARGETS,
  EXPIRY_TYPES,
  PROPERTY_GROUPS,
  RARITY_BY_MIN_TIER,
  STATUSES,
  WEAPON_PROPERTIES,
  getPropertyDefinition
} from "../../module/registry/index.mjs";
import { ABILITY_KEYS, SKILL_KEYS } from "../../module/constants.mjs";
import { MODIFIER_TARGETS } from "../../module/rules/modifiers.mjs";

const CAMEL_CASE = /^[a-z][a-zA-Z]*$/;
const english = JSON.parse(readFileSync(new URL("../../lang/en.json", import.meta.url), "utf8"));
const groupKeys = PROPERTY_GROUPS.map((group) => group.key);

test("the registry has 31 weapon and 28 armor properties, with unique camelCase keys", () => {
  assert.equal(WEAPON_PROPERTIES.length, 31);
  assert.equal(ARMOR_PROPERTIES.length, 28);
  for (const list of [WEAPON_PROPERTIES, ARMOR_PROPERTIES]) {
    const keys = list.map((entry) => entry.key);
    assert.equal(new Set(keys).size, keys.length, "duplicate key");
    for (const key of keys) assert.match(key, CAMEL_CASE);
  }
});

test("Compact is a Tier 1 gun attribute (rules v0.1.2, R-28)", () => {
  const compact = getPropertyDefinition("weapon", "compact");
  assert.equal(compact.group, "attribute");
  assert.equal(compact.minTier, 1);
  assert.deepEqual([...compact.applies], ["gun"]);
});

test("every property has a valid group, tier floor, rarity and activation", () => {
  for (const entry of [...WEAPON_PROPERTIES, ...ARMOR_PROPERTIES]) {
    assert.ok(groupKeys.includes(entry.group), `${entry.key}: group ${entry.group}`);
    assert.ok(entry.minTier >= 1 && entry.minTier <= 5, `${entry.key}: minTier`);
    assert.equal(entry.rarity, RARITY_BY_MIN_TIER[entry.minTier]);
    assert.equal(entry.heroDiceCost !== null, entry.group === "heroDice", `${entry.key}: cost`);
    if (entry.heroDiceCost) assert.ok(entry.heroDiceCost.min >= 1, `${entry.key}: cost ≥ 1`);
  }
});

test("only requirement properties are free (they don't count against the property budget)", () => {
  for (const entry of [...WEAPON_PROPERTIES, ...ARMOR_PROPERTIES]) {
    assert.equal(entry.isFree, entry.group === "requirement", entry.key);
  }
  const freeWeaponKeys = WEAPON_PROPERTIES.filter((entry) => entry.isFree).map(
    (entry) => entry.key
  );
  assert.deepEqual(freeWeaponKeys.sort(), [
    "arcaneBound",
    "cybernetic",
    "servoAssisted",
    "strengthGated"
  ]);
});

test("weapon properties name at least one weapon category; armor properties name none", () => {
  for (const entry of WEAPON_PROPERTIES) {
    assert.ok(entry.applies.length > 0, entry.key);
    for (const category of entry.applies) assert.ok(["melee", "missile", "gun"].includes(category));
  }
  for (const entry of ARMOR_PROPERTIES) assert.equal(entry.applies.length, 0, entry.key);
});

test("there are 18 statuses: the 17 standard ones (incl. Imbalanced, Unconscious) plus Dead", () => {
  const ids = STATUSES.map((entry) => entry.id);
  assert.equal(ids.length, 18);
  assert.equal(new Set(ids).size, 18);
  for (const id of ["imbalanced", "unconscious", "dead"]) assert.ok(ids.includes(id), id);
  for (const id of ids) assert.match(id, CAMEL_CASE);
});

test("every status uses known expiry types, clear methods, effect targets and automation levels", () => {
  for (const entry of STATUSES) {
    assert.ok(EXPIRY_TYPES.includes(entry.expiry.type), `${entry.id}: expiry`);
    if (entry.expiry.type === "rounds") assert.ok(entry.expiry.rounds >= 1, entry.id);
    assert.ok(AUTOMATION_LEVELS.includes(entry.automation), `${entry.id}: automation`);
    for (const method of entry.clearedBy) {
      assert.ok(CLEAR_METHODS.includes(method.method), `${entry.id}: ${method.method}`);
      if (method.skill)
        assert.ok(SKILL_KEYS.includes(method.skill), `${entry.id}: ${method.skill}`);
      if (method.ability)
        assert.ok(ABILITY_KEYS.includes(method.ability), `${entry.id}: ${method.ability}`);
    }
    for (const effect of entry.effects) {
      assert.ok(EFFECT_TARGETS.includes(effect.target), `${entry.id}: ${effect.target}`);
    }
  }
});

test("R-22: ongoing damage ignores DR", () => {
  for (const entry of STATUSES.filter((status) => status.ongoingDamage)) {
    assert.equal(entry.ongoingDamage.ignoresDR, true, entry.id);
  }
});

test("every registry label has an English string", () => {
  const labels = [
    ...WEAPON_PROPERTIES.map((entry) => entry.label),
    ...ARMOR_PROPERTIES.map((entry) => entry.label),
    ...STATUSES.map((entry) => entry.label)
  ];
  for (const label of labels) assert.equal(typeof english[label], "string", label);
});

test("registry records are frozen", () => {
  assert.ok(Object.isFrozen(WEAPON_PROPERTIES));
  assert.ok(Object.isFrozen(WEAPON_PROPERTIES[0]));
  assert.ok(Object.isFrozen(STATUSES[0].effects));
});

test("Strength-Gated fits missile weapons too (rules review, S1-10)", () => {
  assert.ok(getPropertyDefinition("weapon", "strengthGated").applies.includes("missile"));
});

test("no status changes both dc.physical and dc.ranged (ranged checks are physical; one status counts once)", () => {
  for (const entry of STATUSES) {
    const targets = entry.effects.map((effect) => effect.target);
    assert.ok(!(targets.includes("dc.physical") && targets.includes("dc.ranged")), entry.id);
  }
});

test("EFFECT_TARGETS is MODIFIER_TARGETS, and SCHEMA.md §8 lists the same targets", () => {
  assert.deepEqual([...EFFECT_TARGETS], Object.keys(MODIFIER_TARGETS));
  const schema = readFileSync(new URL("../../docs/SCHEMA.md", import.meta.url), "utf8");
  const section = schema.slice(schema.indexOf("### Modifier targets"), schema.indexOf("## 9."));
  const listed = [...section.matchAll(/^\| `([a-zA-Z]+\.[a-zA-Z]+)`/gm)].map((match) => match[1]);
  assert.deepEqual(listed.sort(), Object.keys(MODIFIER_TARGETS).sort());
});
