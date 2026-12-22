/**
 * Pure rules math for character creation: ability DCs, skill DCs and skill points.
 * No Foundry globals; unit-tested in tests/unit/rules-character.test.mjs.
 * Data models call into it from S1-07/S1-08; it never reads or writes documents.
 */
import { RULES } from "../constants.mjs";

/**
 * Throw unless `value` is an integer.
 * @param {string} name
 * @param {*} value
 * @throws {TypeError}
 */
function assertInteger(name, value) {
  if (!Number.isInteger(value)) throw new TypeError(`${name} must be an integer, got ${value}`);
}

/**
 * Sum a list of integer modifiers.
 * @param {number[]} modifiers
 * @returns {number}
 */
function sumModifiers(modifiers) {
  let sum = 0;
  for (const modifier of modifiers) {
    assertInteger("modifier", modifier);
    sum += modifier;
  }
  return sum;
}

/**
 * Ability DC from a roll or entered value, with the rolled floor of 8 applied (R-05).
 * @param {number} rolledDC
 * @returns {number}
 */
export function rolledAbilityDC(rolledDC) {
  assertInteger("rolledDC", rolledDC);
  return Math.max(RULES.abilityRolledFloor, rolledDC);
}

/**
 * Ability DC after race modifiers (R-05). Race modifiers may take the DC below the rolled floor;
 * there is no hard floor, only a soft one that the sheet warns about.
 * @param {number} rolledDC                Rolled or entered DC (floored to 8 first).
 * @param {number[]} [raceModifiers=[]]    Race ability modifiers (negative is better, R-03).
 * @returns {{dc: number, isBelowSoftFloor: boolean}}
 */
export function abilityDC(rolledDC, raceModifiers = []) {
  const dc = rolledAbilityDC(rolledDC) + sumModifiers(raceModifiers);
  return { dc, isBelowSoftFloor: dc < RULES.abilitySoftFloor };
}

/**
 * Skill points an ability's group gets: (20 − ability DC) × 3 (file 02 step 3), where the ability
 * DC is the one **after race modifiers** (R-04).
 * @param {number} abilityDCAfterRace
 * @returns {number}
 */
export function skillPointPool(abilityDCAfterRace) {
  assertInteger("abilityDCAfterRace", abilityDCAfterRace);
  return (RULES.skillPointBase - abilityDCAfterRace) * RULES.skillPointMultiplier;
}

/**
 * Skill DC bought with skill points, with the buy floor applied (R-06: points cannot buy below 8).
 * @param {number} boughtDC
 * @returns {number}
 */
export function boughtSkillDC(boughtDC) {
  assertInteger("boughtDC", boughtDC);
  return Math.max(RULES.skillBuyFloor, boughtDC);
}

/**
 * Skill points spent lowering one skill from the start DC (each step costs 1 point; file 02).
 * @param {number} boughtDC  The skill's bought DC (floored to 8 first).
 * @returns {number}
 */
export function skillPointCost(boughtDC) {
  return RULES.skillStartDC - boughtSkillDC(boughtDC);
}

/**
 * Final skill DC: bought DC plus class and background modifiers, which stack and may go below the
 * buy floor, down to the absolute floor of 5 (R-06).
 * @param {number} boughtDC
 * @param {number[]} [modifiers=[]]  Class, background (and race) skill modifiers.
 * @returns {number}
 */
export function skillDC(boughtDC, modifiers = []) {
  return Math.max(RULES.skillAbsoluteFloor, boughtSkillDC(boughtDC) + sumModifiers(modifiers));
}

/**
 * Skill-point budget for one ability group (file 02 step 3, R-04).
 * @param {number} abilityDCAfterRace     See {@link abilityDC}.
 * @param {number[]} boughtSkillDCs       The bought DCs of the group's skills.
 * @returns {{pool: number, spent: number, remaining: number, isOverspent: boolean}}
 */
export function skillPointBudget(abilityDCAfterRace, boughtSkillDCs) {
  const pool = skillPointPool(abilityDCAfterRace);
  const spent = boughtSkillDCs.reduce((sum, dc) => sum + skillPointCost(dc), 0);
  return { pool, spent, remaining: pool - spent, isOverspent: spent > pool };
}
