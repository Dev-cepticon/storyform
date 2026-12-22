import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ABILITY_KEYS,
  SKILLS_BY_ABILITY,
  SKILL_KEYS,
  SKILL_ABILITY,
  ORIGIN_TYPES,
  ITEM_TYPES,
  RULES
} from "../../module/constants.mjs";

test("constants load without Foundry globals", () => {
  assert.equal(typeof globalThis.foundry, "undefined");
  assert.deepEqual([...ABILITY_KEYS], ["str", "dex", "int", "cha"]);
});

test("every ability governs exactly four skills, 16 in total, no duplicates", () => {
  for (const ability of ABILITY_KEYS) assert.equal(SKILLS_BY_ABILITY[ability].length, 4);
  assert.equal(SKILL_KEYS.length, 16);
  assert.equal(new Set(SKILL_KEYS).size, 16);
});

test("SKILL_ABILITY is the exact reverse of SKILLS_BY_ABILITY", () => {
  for (const ability of ABILITY_KEYS) {
    for (const skill of SKILLS_BY_ABILITY[ability]) assert.equal(SKILL_ABILITY[skill], ability);
  }
  assert.equal(Object.keys(SKILL_ABILITY).length, SKILL_KEYS.length);
});

test("origin types are item types", () => {
  for (const type of ORIGIN_TYPES) assert.ok(ITEM_TYPES.includes(type));
});

test("rule constants keep the values the 0.2.6 code used", () => {
  assert.equal(RULES.skillStartDC, 20);
  assert.equal((RULES.skillPointBase - 14) * RULES.skillPointMultiplier, 18);
  assert.equal(RULES.attackPenaltyStep * 2, 4);
  assert.equal(RULES.heroDiceStartDefault, 5);
  assert.equal(RULES.hpBaselineDefault, 15);
  assert.equal(RULES.successComparator, "gt");
});

test("exported constants are frozen", () => {
  assert.ok(Object.isFrozen(RULES));
  assert.ok(Object.isFrozen(SKILLS_BY_ABILITY.str));
  assert.throws(() => { "use strict"; RULES.skillStartDC = 1; }, TypeError);
});
