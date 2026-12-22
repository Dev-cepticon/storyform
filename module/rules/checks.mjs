/**
 * Pure rules math for d20 checks: DCs, Difficulty, the multi-attack penalty and outcomes.
 * No Foundry globals; unit-tested in tests/unit/rules-checks.test.mjs. Not wired into
 * sheets or rolls yet (S1-07/S1-08 and later stories call into it).
 */
import { RULES } from "../constants.mjs";
import { assertInteger, sumIntegers } from "./assert.mjs";

/** Outcome values returned by {@link resolveOutcome}. */
export const OUTCOMES = Object.freeze({
  critical: "critical",
  success: "success",
  failure: "failure",
  fumble: "fumble"
});

/** Comparators for the success test (R-01): "gt" is the core rule, "gte" the optional one. */
export const SUCCESS_COMPARATORS = Object.freeze(["gt", "gte"]);

/**
 * Sum Difficulty modifiers and clamp the total to ±5 (R-12 caps it at +5; the rules text,
 * file 03, bounds the negative side at −5 as well).
 * @param {number|number[]} difficulties  One Difficulty or a list of them (+ harder, − easier).
 * @returns {number} The clamped total Difficulty.
 * @throws {TypeError} If any entry is not an integer.
 */
export function totalDifficulty(difficulties = 0) {
  const list = Array.isArray(difficulties) ? difficulties : [difficulties];
  const sum = sumIntegers("difficulty", list);
  return Math.max(-RULES.difficultyCap, Math.min(RULES.difficultyCap, sum));
}

/**
 * DC added by the multi-attack penalty (file 04: second attack +2, third +4).
 *
 * R-44: free attacks (a Reaction, or an attack a perk grants at no action cost) do not count:
 * they take no penalty and do not raise it for later attacks. Callers therefore pass the number
 * of earlier **non-free** attacks this turn, and pass `isFree: true` for a free attack.
 * Indexes past the third attack are clamped to the third attack's penalty (+4) as a safety bound.
 *
 * @param {number} [attackIndex=0]  Earlier non-free attacks this turn (0 for the first attack).
 * @param {object} [options]
 * @param {boolean} [options.isFree=false]  This attack is free (R-44), so it takes no penalty.
 * @returns {number}
 * @throws {RangeError} If the index is negative.
 */
export function attackPenalty(attackIndex = 0, { isFree = false } = {}) {
  assertInteger("attackIndex", attackIndex);
  if (attackIndex < 0) throw new RangeError(`attackIndex cannot be negative, got ${attackIndex}`);
  if (isFree) return 0;
  return Math.min(attackIndex, RULES.maxAttackIndex) * RULES.attackPenaltyStep;
}

/**
 * The DC a roll must beat: base DC + capped Difficulty + other DC modifiers + multi-attack penalty.
 * All modifiers are DC changes, negative is easier (R-03). Only the GM's situational Difficulty
 * is capped (R-12); perk, Derp and status modifiers are not, and the multi-attack penalty sits
 * on top of the cap (R-44).
 * @param {object} options
 * @param {number} options.baseDC                 Skill or ability DC (already floored).
 * @param {number|number[]} [options.difficulty=0] Situational Difficulty modifier(s) (R-12).
 * @param {number[]} [options.modifiers=[]]       Other DC modifiers (perks, Derps, statuses).
 * @param {number} [options.attackIndex=0]        Earlier non-free attacks this turn (R-44).
 * @param {boolean} [options.isFreeAttack=false]  A free attack takes no penalty (R-44).
 * @returns {number}
 * @example effectiveDC({ baseDC: 12, difficulty: [2, 5], attackIndex: 1 }) // 12 + 5 + 2 = 19
 */
export function effectiveDC({
  baseDC,
  difficulty = 0,
  modifiers = [],
  attackIndex = 0,
  isFreeAttack = false
}) {
  assertInteger("baseDC", baseDC);
  const otherModifiers = sumIntegers("modifier", modifiers);
  const penalty = attackPenalty(attackIndex, { isFree: isFreeAttack });
  return baseDC + totalDifficulty(difficulty) + otherModifiers + penalty;
}

/**
 * Average several DCs for one combined roll, rounding down (R-12; file 05 averaged DC roll).
 * @param {number[]} dcs  At least one DC.
 * @returns {number}
 * @throws {RangeError} If the list is empty.
 */
export function averageDC(dcs) {
  if (!Array.isArray(dcs) || dcs.length === 0) throw new RangeError("averageDC needs at least one DC");
  return Math.floor(sumIntegers("dc", dcs) / dcs.length);
}

/**
 * Whether a total beats a DC (R-01: total > DC; the optional world rule is total ≥ DC).
 * Ignores natural 1/20; use {@link resolveOutcome} for a full check.
 * @param {number} total
 * @param {number} dc
 * @param {"gt"|"gte"} [comparator=RULES.successComparator]
 * @returns {boolean}
 * @throws {RangeError} If the comparator is unknown.
 */
export function beatsDC(total, dc, comparator = RULES.successComparator) {
  if (!SUCCESS_COMPARATORS.includes(comparator)) throw new RangeError(`Unknown comparator ${comparator}`);
  return comparator === "gte" ? total >= dc : total > dc;
}

/**
 * Resolve a d20 check (skill, ability or attack) against its final DC.
 *
 * - R-02: a natural 20 always succeeds, as a critical.
 * - R-02: a natural 1 with no Hero Dice added always fails (fumble). With Hero Dice added, the
 *   total is compared normally; beating the DC is a full success.
 * - R-08: Hero Dice add to the total and may be added before or after seeing the d20.
 * - R-07: ability checks use the same function with the ability DC.
 * - Optional "Skill Based Criticals" (file 10): beating the DC by more than 5 is a critical,
 *   missing it by more than 5 a fumble. R-13 limits it to non-combat checks, so attack rolls
 *   must pass `skillBasedCriticals: false` even when the world setting is on.
 *
 * @param {object} options
 * @param {number} options.natural              The natural d20 result, 1–20.
 * @param {number} options.dc                   The final DC (see {@link effectiveDC}).
 * @param {number} [options.heroDice=0]         Sum of the Hero Dice rolled for this check (0 = none).
 * @param {"gt"|"gte"} [options.comparator]     Success test (R-01); defaults to the core rule.
 * @param {boolean} [options.skillBasedCriticals=false]  Apply the optional margin criticals.
 * @returns {{outcome: string, isSuccess: boolean, total: number, margin: number}}
 *   `margin` is total − DC.
 * @throws {RangeError} If `natural` is not 1–20 or `heroDice` is negative.
 */
export function resolveOutcome({
  natural,
  dc,
  heroDice = 0,
  comparator = RULES.successComparator,
  skillBasedCriticals = false
}) {
  assertInteger("natural", natural);
  assertInteger("dc", dc);
  assertInteger("heroDice", heroDice);
  if (natural < RULES.fumbleDie || natural > RULES.critDie) {
    throw new RangeError(`natural must be ${RULES.fumbleDie}–${RULES.critDie}, got ${natural}`);
  }
  if (heroDice < 0) throw new RangeError(`heroDice cannot be negative, got ${heroDice}`);

  const total = natural + heroDice;
  const margin = total - dc;
  const result = (outcome) => ({
    outcome,
    isSuccess: outcome === OUTCOMES.critical || outcome === OUTCOMES.success,
    total,
    margin
  });

  if (natural === RULES.critDie) return result(OUTCOMES.critical);
  // R-02: a natural 1 is only rescued by Hero Dice; with none added it always fails.
  if (natural === RULES.fumbleDie && heroDice === 0) return result(OUTCOMES.fumble);

  const isSuccess = beatsDC(total, dc, comparator);
  if (skillBasedCriticals) {
    if (isSuccess && margin > RULES.skillCritMargin) return result(OUTCOMES.critical);
    if (!isSuccess && -margin > RULES.skillCritMargin) return result(OUTCOMES.fumble);
  }
  // A natural 1 pushed past the DC by Hero Dice is a full success (R-02); one that still
  // misses stays a fumble, because the die was still a natural 1.
  if (isSuccess) return result(OUTCOMES.success);
  return result(natural === RULES.fumbleDie ? OUTCOMES.fumble : OUTCOMES.failure);
}
