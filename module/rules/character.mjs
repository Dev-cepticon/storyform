/**
 * Pure rules math for character creation: ability DCs, skill DCs and skill points.
 * No Foundry globals; unit-tested in tests/unit/rules-character.test.mjs.
 * Data models call into it from S1-07/S1-08; it never reads or writes documents.
 */
import { ABILITY_KEYS, RULES, SKILLS_BY_ABILITY } from "../constants.mjs";
import { assertInteger, sumIntegers } from "./assert.mjs";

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
  const dc = rolledAbilityDC(rolledDC) + sumIntegers("raceModifier", raceModifiers);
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
  return Math.max(RULES.skillAbsoluteFloor, boughtSkillDC(boughtDC) + sumIntegers("modifier", modifiers));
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

/**
 * Sum a race's ability modifiers per ability (file 02 step 2). Entries for unknown abilities or
 * with a blank modifier are ignored, so half-edited homebrew races don't break the sheet.
 * @param {Array<{ability: string, modifier: number}>} [abilityModifiers=[]]
 * @returns {Record<string, number>} Every ability key, 0 when the race doesn't change it.
 */
export function raceAbilityModifiers(abilityModifiers = []) {
  const totals = Object.fromEntries(ABILITY_KEYS.map((key) => [key, 0]));
  for (const entry of abilityModifiers ?? []) {
    if (!(entry?.ability in totals) || !Number.isInteger(entry.modifier)) continue;
    totals[entry.ability] += entry.modifier;
  }
  return totals;
}

/**
 * Ability groups whose skill points are overspent, counted from the ability DC **after** race
 * modifiers (R-04). Used for the sheet warning; nothing is blocked or changed (PO decision P4).
 * @param {Record<string, number>} abilityDCs      Stored (rolled) ability DCs by key.
 * @param {Record<string, number>} skillDCs        Bought skill DCs by key.
 * @param {Record<string, number>} [raceModifiers] From {@link raceAbilityModifiers}.
 * @returns {Array<{ability: string, dc: number, raceModifier: number, pool: number, spent: number}>}
 */
export function overspentAbilities(abilityDCs, skillDCs, raceModifiers = {}) {
  const overspent = [];
  for (const ability of ABILITY_KEYS) {
    const raceModifier = raceModifiers[ability] ?? 0;
    const { dc } = abilityDC(abilityDCs[ability], [raceModifier]);
    const budget = skillPointBudget(
      dc,
      SKILLS_BY_ABILITY[ability].map((skill) => skillDCs[skill])
    );
    if (budget.isOverspent) overspent.push({ ability, dc, raceModifier, pool: budget.pool, spent: budget.spent });
  }
  return overspent;
}
