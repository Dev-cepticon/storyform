/**
 * Pure rules math for damage: DR, critical doubling and extra damage dice.
 * No Foundry globals and no dice rolling; callers roll and pass totals in.
 * Unit-tested in tests/unit/rules-damage.test.mjs.
 */
import { RULES } from "../constants.mjs";

/** Matches one dice term such as "2d6" in a damage formula. */
const DICE_TERM = /(\d*)d(\d+)/gi;

/**
 * Throw unless `value` is a non-negative integer.
 * @param {string} name
 * @param {*} value
 * @throws {TypeError|RangeError}
 */
function assertNonNegativeInteger(name, value) {
  if (!Number.isInteger(value)) throw new TypeError(`${name} must be an integer, got ${value}`);
  if (value < 0) throw new RangeError(`${name} cannot be negative, got ${value}`);
}

/**
 * Damage left after the target's DR (file 04; R-10: DR is armor DR plus innate race DR).
 * Damage never goes below 0. Piercing ignores part of the DR (R-23, provisional).
 * @param {number} damage                Damage total before DR.
 * @param {number} dr                    Target's total DR that applies to this damage.
 * @param {object} [options]
 * @param {boolean} [options.isPiercing=false]  The weapon has Piercing.
 * @returns {number}
 * @example damageAfterDR(7, 3, { isPiercing: true }) // 7 − (3 − 2) = 6
 */
export function damageAfterDR(damage, dr, { isPiercing = false } = {}) {
  assertNonNegativeInteger("damage", damage);
  assertNonNegativeInteger("dr", dr);
  const ignoredDR = isPiercing ? RULES.piercingDR : 0;
  const effectiveDR = Math.max(0, dr - ignoredDR);
  return Math.max(0, damage - effectiveDR);
}

/**
 * Damage total before DR (R-20). On a critical the rolled total is doubled; Hero Dice added
 * to the damage roll (R-08) are added after doubling. Extra dice from "+1 damage die" or
 * Vicious belong in the rolled formula (see {@link addDamageDie}), so they are doubled.
 * @param {number} rolledTotal           Total of the weapon's damage roll.
 * @param {object} [options]
 * @param {boolean} [options.isCritical=false]
 * @param {number} [options.heroDice=0]  Sum of Hero Dice added to the damage roll.
 * @returns {number}
 */
export function critDamage(rolledTotal, { isCritical = false, heroDice = 0 } = {}) {
  assertNonNegativeInteger("rolledTotal", rolledTotal);
  assertNonNegativeInteger("heroDice", heroDice);
  const multiplier = isCritical ? RULES.critDamageMultiplier : 1;
  return rolledTotal * multiplier + heroDice;
}

/**
 * Final damage dealt by a hit, in rules order (R-20): roll, double on a critical, add Hero
 * Dice, then subtract DR.
 * @param {object} options
 * @param {number} options.rolledTotal
 * @param {number} options.dr
 * @param {boolean} [options.isCritical=false]
 * @param {number} [options.heroDice=0]
 * @param {boolean} [options.isPiercing=false]
 * @returns {number}
 */
export function attackDamage({ rolledTotal, dr, isCritical = false, heroDice = 0, isPiercing = false }) {
  return damageAfterDR(critDamage(rolledTotal, { isCritical, heroDice }), dr, { isPiercing });
}

/**
 * Add "+1 damage die" to a formula: one more of the largest die in it (R-20). Used by
 * Vicious on a critical, before doubling. When the largest die appears in more than one
 * term, the first such term gets the extra die.
 * @param {string} formula  A damage formula such as "2d3+2d2" or "1d6+1".
 * @returns {string} The formula with one die added, e.g. "3d3+2d2".
 * @throws {RangeError} If the formula has no dice.
 */
export function addDamageDie(formula) {
  const terms = [...String(formula).matchAll(DICE_TERM)];
  if (terms.length === 0) throw new RangeError(`No dice in damage formula "${formula}"`);
  const largest = terms.reduce((best, term) => (Number(term[2]) > Number(best[2]) ? term : best));
  const count = largest[1] === "" ? 1 : Number(largest[1]);
  const replacement = `${count + 1}d${largest[2]}`;
  return formula.slice(0, largest.index) + replacement + formula.slice(largest.index + largest[0].length);
}
