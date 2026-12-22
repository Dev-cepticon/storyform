// Unit tests for module/rules/damage.mjs (S1-05, E05). Each test cites the ruling it checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDamageDie,
  attackDamage,
  damageBeforeDR,
  damageAfterDR
} from "../../module/rules/index.mjs";

test("R-10: when damage exceeds DR, then DR is subtracted from the total", () => {
  assert.equal(damageAfterDR(7, 2), 5);
});

test("R-10: when DR is equal to or higher than the damage, then the damage is 0, never negative", () => {
  assert.equal(damageAfterDR(3, 3), 0);
  assert.equal(damageAfterDR(2, 5), 0);
  assert.equal(damageAfterDR(0, 0), 0);
});

test("R-23 (provisional): when the weapon has Piercing, then it ignores 2 DR but not below 0 DR", () => {
  assert.equal(damageAfterDR(7, 3, { isPiercing: true }), 6);
  assert.equal(damageAfterDR(7, 1, { isPiercing: true }), 7);
});

test("R-10: when damage or DR is negative or fractional, then damageAfterDR throws", () => {
  assert.throws(() => damageAfterDR(-1, 0), RangeError);
  assert.throws(() => damageAfterDR(5, 1.5), TypeError);
});

test("R-20: when a hit is critical, then the rolled total is doubled before DR", () => {
  assert.equal(damageBeforeDR(5, { isCritical: true }), 10);
  assert.equal(attackDamage({ rolledTotal: 5, dr: 3, isCritical: true }), 7);
});

test("R-20 + R-08: when Hero Dice boost critical damage, then they are added after doubling", () => {
  assert.equal(damageBeforeDR(5, { isCritical: true, heroDice: 4 }), 14);
  assert.equal(attackDamage({ rolledTotal: 5, dr: 2, isCritical: true, heroDice: 4 }), 12);
});

test("R-08: when Hero Dice boost a normal hit, then they add to damage before DR", () => {
  assert.equal(attackDamage({ rolledTotal: 3, dr: 4, heroDice: 2 }), 1);
});

test("R-20: when '+1 damage die' applies, then one more of the largest die is added", () => {
  assert.equal(addDamageDie("2d3+2d2"), "3d3+2d2");
  assert.equal(addDamageDie("1d6+1d4"), "2d6+1d4");
  assert.equal(addDamageDie("1d4+1d10"), "1d4+2d10");
  assert.equal(addDamageDie("d8"), "2d8");
  assert.equal(addDamageDie("5d2"), "6d2");
});

test("R-20: when a formula has no dice, then addDamageDie throws", () => {
  assert.throws(() => addDamageDie("3"), RangeError);
});
