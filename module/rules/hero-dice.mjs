/**
 * Pure rules math for the Hero Dice pool: gaining up to the cap, spending, and which rolls
 * they may boost. No Foundry globals; unit-tested in tests/unit/rules-hero-dice.test.mjs.
 */
import { RULES } from "../constants.mjs";
import { assertNonNegativeInteger } from "./assert.mjs";

/** Roll kinds Hero Dice may boost (R-08: checks, attacks, damage and healing; not initiative). */
export const BOOSTABLE_ROLLS = Object.freeze(["check", "attack", "damage", "healing"]);

/**
 * Add Hero Dice to a pool, up to the cap; dice past the cap are lost (R-08). Used for the
 * session-start award (+1) and GM awards.
 * @param {number} current
 * @param {number} [amount=1]
 * @param {number} [cap=RULES.heroDiceCapDefault]  World cap (R-08 optional setting).
 * @returns {{value: number, lost: number}}
 */
export function gainHeroDice(current, amount = 1, cap = RULES.heroDiceCapDefault) {
  assertNonNegativeInteger("current", current);
  assertNonNegativeInteger("amount", amount);
  assertNonNegativeInteger("cap", cap);
  // A pool already over a lowered cap keeps its dice; it just can't grow.
  const value = Math.max(current, Math.min(cap, current + amount));
  return { value, lost: current + amount - value };
}

/**
 * Whether a pool can pay a Hero Dice cost.
 * @param {number} current
 * @param {number} cost
 * @returns {boolean}
 */
export function canSpendHeroDice(current, cost) {
  assertNonNegativeInteger("current", current);
  assertNonNegativeInteger("cost", cost);
  return cost >= 1 && cost <= current;
}

/**
 * Spend Hero Dice from a pool (a Boost or a Hero Dice Ability; file 04: cost is at least 1).
 * @param {number} current
 * @param {number} cost
 * @returns {{value: number, spent: number}} The new pool value and the dice spent.
 * @throws {RangeError} If the cost is below 1 or more than the pool holds.
 */
export function spendHeroDice(current, cost) {
  if (!canSpendHeroDice(current, cost)) {
    throw new RangeError(`Cannot spend ${cost} Hero Dice from a pool of ${current}`);
  }
  return { value: current - cost, spent: cost };
}

/**
 * Whether Hero Dice may be added to a kind of roll (R-08).
 * @param {string} rollKind  e.g. "check", "attack", "damage", "healing", "initiative".
 * @returns {boolean}
 */
export function canBoostRoll(rollKind) {
  return BOOSTABLE_ROLLS.includes(rollKind);
}
