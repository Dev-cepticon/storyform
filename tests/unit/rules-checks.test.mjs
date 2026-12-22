// Unit tests for module/rules/checks.mjs (S1-05, E05). Each test cites the ruling it checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attackPenalty,
  averageDC,
  beatsDC,
  effectiveDC,
  resolveOutcome,
  totalDifficulty
} from "../../module/rules/index.mjs";

// ── R-01 success threshold ─────────────────────────────────────────
test("R-01: when the total is higher than the DC, then the check succeeds", () => {
  const result = resolveOutcome({ natural: 13, dc: 12 });
  assert.equal(result.outcome, "success");
  assert.equal(result.isSuccess, true);
});

test("R-01: when the total equals the DC under the core rule, then the check fails", () => {
  const result = resolveOutcome({ natural: 12, dc: 12 });
  assert.equal(result.outcome, "failure");
  assert.equal(result.isSuccess, false);
});

test("R-01: when the optional 'roll meets DC' rule is on, then a total equal to the DC succeeds", () => {
  assert.equal(resolveOutcome({ natural: 12, dc: 12, comparator: "gte" }).outcome, "success");
  assert.equal(resolveOutcome({ natural: 11, dc: 12, comparator: "gte" }).outcome, "failure");
});

test("R-01: when the DC is 18, then 18 fails and 19 succeeds (file 03 example)", () => {
  assert.equal(beatsDC(18, 18), false);
  assert.equal(beatsDC(19, 18), true);
});

test("R-01: when an unknown comparator is given, then beatsDC throws", () => {
  assert.throws(() => beatsDC(10, 10, "lt"), RangeError);
});

// ── R-02 natural 20 and natural 1 ─────────────────────────────────
test("R-02: when the d20 shows a natural 20, then the check is a critical even above DC 20", () => {
  const result = resolveOutcome({ natural: 20, dc: 25 });
  assert.equal(result.outcome, "critical");
  assert.equal(result.isSuccess, true);
});

test("R-02: when a natural 1 has no Hero Dice, then it fails even against a very low DC", () => {
  const result = resolveOutcome({ natural: 1, dc: 0 });
  assert.equal(result.outcome, "fumble");
  assert.equal(result.isSuccess, false);
});

test("R-02: when Hero Dice push a natural 1 above the DC, then it is a full success", () => {
  const result = resolveOutcome({ natural: 1, heroDice: 9, dc: 9 });
  assert.equal(result.total, 10);
  assert.equal(result.outcome, "success");
});

test("R-02: when Hero Dice on a natural 1 only reach the DC, then it still fails (fumble)", () => {
  const result = resolveOutcome({ natural: 1, heroDice: 8, dc: 9 });
  assert.equal(result.isSuccess, false);
  assert.equal(result.outcome, "fumble");
});

test("R-02 + R-01: when Hero Dice bring a natural 1 to the DC under 'roll meets DC', then it succeeds", () => {
  assert.equal(
    resolveOutcome({ natural: 1, heroDice: 8, dc: 9, comparator: "gte" }).outcome,
    "success"
  );
});

test("R-02: when the natural is outside 1–20, then resolveOutcome throws", () => {
  assert.throws(() => resolveOutcome({ natural: 0, dc: 10 }), RangeError);
  assert.throws(() => resolveOutcome({ natural: 21, dc: 10 }), RangeError);
  assert.throws(() => resolveOutcome({ natural: 2.5, dc: 10 }), TypeError);
});

// ── R-07 ability checks ────────────────────────────────────────────
test("R-07: when an ability check is rolled, then it uses the same success test against the ability DC", () => {
  const abilityDCAfterRace = 11;
  assert.equal(resolveOutcome({ natural: 12, dc: abilityDCAfterRace }).outcome, "success");
  assert.equal(resolveOutcome({ natural: 11, dc: abilityDCAfterRace }).outcome, "failure");
});

// ── R-08 Hero Dice on checks ───────────────────────────────────────
test("R-08: when Hero Dice are added after seeing a failing d20, then they can turn it into a success", () => {
  assert.equal(resolveOutcome({ natural: 10, dc: 14 }).outcome, "failure");
  const boosted = resolveOutcome({ natural: 10, heroDice: 5, dc: 14 });
  assert.equal(boosted.total, 15);
  assert.equal(boosted.outcome, "success");
  assert.equal(boosted.margin, 1);
});

test("R-08: when a negative Hero Dice total is given, then resolveOutcome throws", () => {
  assert.throws(() => resolveOutcome({ natural: 10, heroDice: -1, dc: 10 }), RangeError);
});

// ── Optional Skill Based Criticals (file 10, R-13) ─────────────────
test("R-13 optional: when beating the DC by more than 5 with margin criticals on, then it is a critical", () => {
  assert.equal(
    resolveOutcome({ natural: 16, dc: 10, skillBasedCriticals: true }).outcome,
    "critical"
  );
  assert.equal(
    resolveOutcome({ natural: 15, dc: 10, skillBasedCriticals: true }).outcome,
    "success"
  );
  assert.equal(resolveOutcome({ natural: 16, dc: 10 }).outcome, "success");
});

test("R-13 optional: when missing the DC by more than 5 with margin criticals on, then it is a fumble", () => {
  assert.equal(resolveOutcome({ natural: 4, dc: 10, skillBasedCriticals: true }).outcome, "fumble");
  assert.equal(
    resolveOutcome({ natural: 5, dc: 10, skillBasedCriticals: true }).outcome,
    "failure"
  );
});

// ── R-12 Difficulty ────────────────────────────────────────────────
test("R-12: when Difficulty modifiers stack past +5, then the total is capped at +5", () => {
  assert.equal(totalDifficulty([2, 5]), 5);
  assert.equal(totalDifficulty([2, 2]), 4);
});

test("R-12: when favourable modifiers stack, then they sum (high ground −2 and Brace −2 is −4)", () => {
  assert.equal(totalDifficulty([-2, -2]), -4);
});

test("R-12 / file 03: when Difficulty totals below −5, then it is clamped at −5", () => {
  assert.equal(totalDifficulty([-5, -2, -2]), -5);
});

test("R-12: when DCs are averaged, then the result rounds down", () => {
  assert.equal(averageDC([10, 14]), 12);
  assert.equal(averageDC([10, 15]), 12);
  assert.throws(() => averageDC([]), RangeError);
});

test("R-12 + R-03: when the DC has cover and a perk, then only the Difficulty is capped", () => {
  // Heavy cover +5 and light cover +2 cap at +5; a −2 DC perk applies on top.
  assert.equal(effectiveDC({ baseDC: 12, difficulty: [5, 2], modifiers: [-2] }), 15);
});

// ── Multi-attack penalty (file 04 / R-13, R-44) ────────────────────
test("file 04 / R-13: when attacking several times in a turn, then the DC rises by +0, +2, +4", () => {
  assert.deepEqual(
    [0, 1, 2].map((index) => attackPenalty(index)),
    [0, 2, 4]
  );
  assert.equal(effectiveDC({ baseDC: 11, attackIndex: 2 }), 15);
});

test("file 04: when the attack index is past the third attack, then the penalty is clamped at +4", () => {
  assert.equal(attackPenalty(3), 4);
  assert.equal(attackPenalty(5), 4);
});

test("file 04: when the attack index is negative, then attackPenalty throws", () => {
  assert.throws(() => attackPenalty(-1), RangeError);
});

test("R-44: when the multi-attack penalty and Difficulty combine, then the penalty sits on top of the cap", () => {
  // Heavy cover +5 (capped) plus the third attack's +4: DC 10 becomes 19, not 15.
  assert.equal(effectiveDC({ baseDC: 10, difficulty: 5, attackIndex: 2 }), 19);
});

test("R-44: when an attack is free (Reaction or perk), then it takes no multi-attack penalty", () => {
  assert.equal(attackPenalty(2, { isFree: true }), 0);
  assert.equal(effectiveDC({ baseDC: 12, attackIndex: 2, isFreeAttack: true }), 12);
});

test("R-44: when a free attack came earlier in the turn, then it does not raise later attacks' penalty", () => {
  // Turn: attack (index 0), free Reaction attack (not counted), attack → still the second attack.
  const nonFreeAttacksBefore = 1;
  assert.equal(attackPenalty(nonFreeAttacksBefore), 2);
});
