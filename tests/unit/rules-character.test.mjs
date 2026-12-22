// Unit tests for module/rules/character.mjs (S1-05, E05). Each test cites the ruling it checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abilityDC,
  overspentAbilities,
  raceAbilityModifiers,
  boughtSkillDC,
  rolledAbilityDC,
  skillDC,
  skillPointBudget,
  skillPointCost,
  skillPointPool
} from "../../module/rules/index.mjs";

// ── R-05 ability DC floors ─────────────────────────────────────────
test("R-05: when a rolled ability DC is below 8, then it counts as 8", () => {
  assert.equal(rolledAbilityDC(6), 8);
  assert.equal(rolledAbilityDC(8), 8);
  assert.equal(rolledAbilityDC(13), 13);
});

test("R-05: when race modifiers apply, then they can take the DC below the rolled floor of 8", () => {
  assert.deepEqual(abilityDC(8, [-2]), { dc: 6, isBelowSoftFloor: false });
});

test("R-05: when a rolled DC below 8 meets a race modifier, then the floor applies first", () => {
  assert.equal(abilityDC(5, [-2]).dc, 6);
});

test("R-05: when race modifiers take a DC below the soft floor of 6, then it is flagged, not blocked", () => {
  assert.deepEqual(abilityDC(8, [-3]), { dc: 5, isBelowSoftFloor: true });
});

test("R-05: when an ability has no race modifier, then its DC is the floored roll", () => {
  assert.deepEqual(abilityDC(15), { dc: 15, isBelowSoftFloor: false });
});

// ── R-04 skill points after race ───────────────────────────────────
test("R-04: when the ability DC is 14, then the pool is (20 − 14) × 3 = 18", () => {
  assert.equal(skillPointPool(14), 18);
});

test("R-04: when a race lowers DC 14 by 2, then the pool uses DC 12 (24 points, not 18)", () => {
  const { dc } = abilityDC(14, [-2]);
  assert.equal(skillPointPool(dc), 24);
});

test("R-04: when a race lowers the floored DC 8 by 2, then the pool uses DC 6 (42 points)", () => {
  assert.equal(skillPointPool(abilityDC(7, [-2]).dc), 42);
});

test("R-04: when a budget was spent against the pre-race pool, then it is not overspent after race", () => {
  // DC 14, race −2: 24 points. Skills bought to 14, 16, 18, 20 cost 6 + 4 + 2 + 0 = 12.
  assert.deepEqual(skillPointBudget(abilityDC(14, [-2]).dc, [14, 16, 18, 20]), {
    pool: 24,
    spent: 12,
    remaining: 12,
    isOverspent: false
  });
});

test("R-04: when a race raises an ability DC, then the pool shrinks and the budget can be overspent", () => {
  // DC 14 with a +1 race modifier: (20 − 15) × 3 = 15. Spending 16 (two skills at 12) is 1 over.
  const budget = skillPointBudget(abilityDC(14, [1]).dc, [12, 12, 20, 20]);
  assert.equal(budget.pool, 15);
  assert.equal(budget.spent, 16);
  assert.equal(budget.remaining, -1);
  assert.equal(budget.isOverspent, true);
});

// ── R-06 skill DC floors ───────────────────────────────────────────
test("R-06: when a skill is bought below DC 8, then it counts as 8 and costs 12 points", () => {
  assert.equal(boughtSkillDC(7), 8);
  assert.equal(skillPointCost(7), 12);
  assert.equal(skillPointCost(20), 0);
});

test("R-06: when class and background modifiers stack, then they lower a skill below 8", () => {
  assert.equal(skillDC(8, [-2, -1]), 5);
  assert.equal(skillDC(10, [-1]), 9);
});

test("R-06: when modifiers would go below 5, then the skill DC stops at the absolute floor of 5", () => {
  assert.equal(skillDC(8, [-2, -2]), 5);
  assert.equal(skillDC(6, [-2, -1, -1]), 5);
});

test("R-06: when a skill has no modifiers, then its DC is the bought DC", () => {
  assert.equal(skillDC(20), 20);
});

// ── R-04 race modifiers and the overspend warning (S1-08) ──────────
test("R-04: when a race has ability modifiers, then they are summed per ability", () => {
  assert.deepEqual(
    raceAbilityModifiers([
      { ability: "cha", modifier: -2 },
      { ability: "int", modifier: -1 },
      { ability: "cha", modifier: 1 }
    ]),
    { str: 0, dex: 0, int: -1, cha: -1 }
  );
});

test("R-04: when race entries are half-edited (unknown ability, blank modifier), then they are ignored", () => {
  assert.deepEqual(
    raceAbilityModifiers([
      { ability: "luck", modifier: -2 },
      { ability: "str", modifier: null }
    ]),
    { str: 0, dex: 0, int: 0, cha: 0 }
  );
  assert.deepEqual(raceAbilityModifiers(undefined), { str: 0, dex: 0, int: 0, cha: 0 });
});

const allSkillsAt = (dc, overrides = {}) =>
  Object.fromEntries(
    [
      "brawling",
      "climb",
      "intimidate",
      "athletics",
      "melee",
      "shooting",
      "piloting",
      "stealth",
      "firstAid",
      "repair",
      "techArcana",
      "perception",
      "charm",
      "deception",
      "gatherInfo",
      "haggle"
    ].map((skill) => [skill, overrides[skill] ?? dc])
  );

test("R-04: when 24 points are spent on Dex 14 with a −2 race, then nothing is overspent", () => {
  // Pool from DC 12 = 24. Melee 14 (6) + Shooting 12 (8) + Stealth 10 (10) = 24.
  const skills = allSkillsAt(20, { melee: 14, shooting: 12, stealth: 10 });
  assert.deepEqual(
    overspentAbilities({ str: 20, dex: 14, int: 20, cha: 20 }, skills, { dex: -2 }),
    []
  );
});

test("R-04: when the same spend has no race modifier, then Dex is overspent (24 of 18)", () => {
  const skills = allSkillsAt(20, { melee: 14, shooting: 12, stealth: 10 });
  assert.deepEqual(overspentAbilities({ str: 20, dex: 14, int: 20, cha: 20 }, skills), [
    { ability: "dex", dc: 14, raceModifier: 0, pool: 18, spent: 24 }
  ]);
});

test("R-04 (P4): when a race raises a DC, then a budget valid before race reads as overspent", () => {
  // Str 14 with a +1 race modifier: pool (20 − 15) × 3 = 15; 18 points were spent.
  const skills = allSkillsAt(20, { brawling: 14, athletics: 14, climb: 14 });
  assert.deepEqual(overspentAbilities({ str: 14, dex: 20, int: 20, cha: 20 }, skills, { str: 1 }), [
    { ability: "str", dc: 15, raceModifier: 1, pool: 15, spent: 18 }
  ]);
});
