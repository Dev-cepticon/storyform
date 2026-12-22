// Unit tests for module/rules/character.mjs (S1-05, E05). Each test cites the ruling it checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abilityDC,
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
