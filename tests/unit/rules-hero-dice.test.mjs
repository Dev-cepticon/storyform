// Unit tests for module/rules/hero-dice.mjs (S1-05, E05). Each test cites the ruling it checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canBoostRoll,
  canSpendHeroDice,
  gainHeroDice,
  spendHeroDice
} from "../../module/rules/index.mjs";

test("R-08: when a session starts, then each character gains 1 Hero Die", () => {
  assert.deepEqual(gainHeroDice(3), { value: 4, lost: 0 });
});

test("R-08: when the pool is at the cap of 5, then the session-start die is lost", () => {
  assert.deepEqual(gainHeroDice(5), { value: 5, lost: 1 });
});

test("R-08: when a GM award would pass the cap, then the excess is lost", () => {
  assert.deepEqual(gainHeroDice(4, 3), { value: 5, lost: 2 });
});

test("R-08 optional setting: when the world cap is 7, then the pool can grow to 7", () => {
  assert.deepEqual(gainHeroDice(5, 3, 7), { value: 7, lost: 1 });
});

test("R-08: when spending Hero Dice the pool holds, then the pool goes down by the cost", () => {
  assert.deepEqual(spendHeroDice(5, 2), { value: 3, spent: 2 });
  assert.deepEqual(spendHeroDice(1, 1), { value: 0, spent: 1 });
});

test("R-08 / file 04: when the cost is more than the pool or below 1, then spending is refused", () => {
  assert.equal(canSpendHeroDice(1, 2), false);
  assert.equal(canSpendHeroDice(3, 0), false);
  assert.throws(() => spendHeroDice(1, 2), RangeError);
});

test("R-08: when the roll is a check, attack, damage or healing, then Hero Dice may boost it", () => {
  for (const kind of ["check", "attack", "damage", "healing"])
    assert.equal(canBoostRoll(kind), true);
});

test("R-08: when the roll is initiative, then Hero Dice may not boost it", () => {
  assert.equal(canBoostRoll("initiative"), false);
});
