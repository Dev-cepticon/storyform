// Unit tests for module/rules/modifiers.mjs (S1-07, E08a): the modifier pipeline.
// Interface: docs/SCHEMA.md §8 (contract v1). Rule citations where a rule decides the behavior.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MODIFIER_TARGETS,
  buildModifierTree,
  changeKeyFor,
  changesFromEffects,
  checkDCModifier,
  dcTargetsForCheck,
  effectiveActions,
  effectiveSpeed,
  getModifier,
  targetFromChangeKey
} from "../../module/rules/index.mjs";

const tree = (...changes) => buildModifierTree(changes).tree;

// ── Change keys ────────────────────────────────────────────────────
test("every target has an Active Effect key system.mod.<target> that maps back to it", () => {
  for (const target of Object.keys(MODIFIER_TARGETS)) {
    assert.equal(targetFromChangeKey(changeKeyFor(target)), target);
  }
  assert.equal(changeKeyFor("dc.physical"), "system.mod.dc.physical");
});

test("when a key is not a pipeline key or names an unknown target, then it is ignored", () => {
  assert.equal(targetFromChangeKey("system.attributes.hp.value"), null);
  assert.equal(targetFromChangeKey("system.mod.dc.nonsense"), null);
  assert.throws(() => changeKeyFor("dc.nonsense"), RangeError);
});

test("when effects are collected, then only pipeline changes are kept, with their source", () => {
  const effects = [
    { id: "e1", name: "Prone", changes: [{ key: "system.mod.dc.againstTarget", value: "-2" }] },
    { id: "e2", name: "Other", changes: [{ key: "system.attributes.dr", value: "1" }] }
  ];
  assert.deepEqual(changesFromEffects(effects), [
    { target: "dc.againstTarget", value: "-2", sourceId: "e1", label: "Prone" }
  ]);
});

// ── Neutral tree and merge rules ───────────────────────────────────
test("with no changes, then every target is neutral", () => {
  const empty = tree();
  assert.equal(empty.dc.all, 0);
  assert.equal(empty.speed.multiplier, 1);
  assert.equal(empty.speed.set, null);
  assert.equal(empty.reaction.lost, false);
  assert.deepEqual(empty.damageTaken.bonusFormula, []);
});

test("when DC changes come from several sources, then they add (R-03: DC changes)", () => {
  const result = tree(
    { target: "dc.all", value: "2", sourceId: "a" },
    { target: "dc.all", value: 1, sourceId: "b" }
  );
  assert.equal(result.dc.all, 3);
  assert.equal(result.sources["dc.all"].length, 2);
});

test("R-45: when two effects halve Speed, then the multipliers stack to a quarter", () => {
  const result = tree(
    { target: "speed.multiplier", value: "0.5", sourceId: "prone" },
    { target: "speed.multiplier", value: 0.5, sourceId: "slowed" }
  );
  assert.equal(result.speed.multiplier, 0.25);
});

test("when several effects set a value, then the lowest wins", () => {
  assert.equal(
    tree({ target: "actions.set", value: 2 }, { target: "actions.set", value: 0 }).actions.set,
    0
  );
});

test("when any effect sets a boolean target, then it is true", () => {
  const result = tree(
    { target: "heroDice.blocked", value: "false" },
    { target: "heroDice.blocked", value: "true" }
  );
  assert.equal(result.heroDice.blocked, true);
});

test("when damage formulas are added against the actor, then they are all kept", () => {
  const result = tree(
    { target: "damageTaken.bonusFormula", value: "1d4" },
    { target: "damageTaken.bonusFormula", value: " 1d4 " }
  );
  assert.deepEqual(result.damageTaken.bonusFormula, ["1d4", "1d4"]);
});

test("when a value is unusable or the target unknown, then it is skipped and reported", () => {
  const { tree: result, ignored } = buildModifierTree([
    { target: "dc.all", value: "two" },
    { target: "dc.all", value: "1.5" },
    { target: "dc.unknown", value: 1 }
  ]);
  assert.equal(result.dc.all, 0);
  assert.equal(ignored.length, 3);
});

test("getModifier reads a target path from the tree", () => {
  assert.equal(getModifier(tree({ target: "dc.ranged", value: 2 }), "dc.ranged"), 2);
});

// ── Which DC targets apply to a check ──────────────────────────────
test("when a Strength skill is checked, then all, physical and strength apply", () => {
  assert.deepEqual(dcTargetsForCheck({ skill: "athletics" }), [
    "dc.all",
    "dc.physical",
    "dc.strength"
  ]);
});

test("when a Shooting attack is rolled, then all, physical, ranged and attack apply", () => {
  assert.deepEqual(dcTargetsForCheck({ skill: "shooting", isAttack: true }), [
    "dc.all",
    "dc.physical",
    "dc.ranged",
    "dc.attack"
  ]);
});

test("when a Charisma ability check is rolled (R-07), then only dc.all applies", () => {
  assert.deepEqual(dcTargetsForCheck({ ability: "cha" }), ["dc.all"]);
});

// ── checkDCModifier ────────────────────────────────────────────────
test("when an Imbalanced-style +2 physical applies to a Melee check, then the DC change is +2", () => {
  const mod = tree({
    target: "dc.physical",
    value: 2,
    sourceId: "imbalanced",
    label: "Imbalanced"
  });
  assert.deepEqual(checkDCModifier(mod, { skill: "melee", isAttack: true }), {
    total: 2,
    reasons: [{ id: "imbalanced", label: "Imbalanced", value: 2 }]
  });
  assert.equal(checkDCModifier(mod, { skill: "charm" }).total, 0);
});

test("when two different statuses match a check, then both apply", () => {
  const mod = tree(
    { target: "dc.all", value: 2, sourceId: "exhausted" },
    { target: "dc.physical", value: 1, sourceId: "poisoned" }
  );
  assert.equal(checkDCModifier(mod, { skill: "stealth" }).total, 3);
});

test("contract §8: when one status matches a check through two targets, then it applies once", () => {
  const mod = tree(
    { target: "dc.physical", value: 2, sourceId: "disoriented" },
    { target: "dc.ranged", value: 2, sourceId: "disoriented" }
  );
  assert.equal(checkDCModifier(mod, { skill: "shooting", isAttack: true }).total, 2);
});

test("when changes have no source id, then each one counts", () => {
  const mod = tree({ target: "dc.all", value: 1 }, { target: "dc.attack", value: 1 });
  assert.equal(checkDCModifier(mod, { skill: "melee", isAttack: true }).total, 2);
});

// ── Speed and actions ──────────────────────────────────────────────
test("R-45: when Speed 3 is halved twice, then it is 3 × 0.25 = 0.75, rounded down once to 0", () => {
  const mod = tree(
    { target: "speed.multiplier", value: 0.5 },
    { target: "speed.multiplier", value: 0.5 }
  );
  assert.equal(effectiveSpeed(3, mod), 0);
  assert.equal(effectiveSpeed(5, mod), 1);
});

test("when Speed is halved once, then it rounds down (Speed 3 → 1)", () => {
  assert.equal(effectiveSpeed(3, tree({ target: "speed.multiplier", value: 0.5 })), 1);
});

test("when an effect sets Speed to 0, then it wins over multipliers", () => {
  const mod = tree({ target: "speed.multiplier", value: 2 }, { target: "speed.set", value: 0 });
  assert.equal(effectiveSpeed(4, mod), 0);
});

test("when the base Speed is missing, then effectiveSpeed returns it unchanged", () => {
  assert.equal(effectiveSpeed(undefined, tree()), undefined);
  assert.equal(effectiveSpeed(3, tree()), 3);
});

test("when a Stunned-style −1 action applies, then 3 actions become 2; a set to 0 wins", () => {
  assert.equal(effectiveActions(tree({ target: "actions.delta", value: -1 })), 2);
  assert.equal(
    effectiveActions(
      tree({ target: "actions.delta", value: -1 }, { target: "actions.set", value: 0 })
    ),
    0
  );
});

// ── S1-07 review follow-ups ────────────────────────────────────────
test("F1: when effects carry a uuid, then the uuid is the source, so two items' effects never merge", () => {
  const changes = changesFromEffects([
    {
      id: "same",
      uuid: "Actor.a.Item.x.ActiveEffect.same",
      name: "A",
      changes: [{ key: "system.mod.dc.all", value: 1 }]
    },
    {
      id: "same",
      uuid: "Actor.a.Item.y.ActiveEffect.same",
      name: "B",
      changes: [{ key: "system.mod.dc.all", value: 1 }]
    }
  ]);
  assert.deepEqual(
    changes.map((change) => change.sourceId),
    ["Actor.a.Item.x.ActiveEffect.same", "Actor.a.Item.y.ActiveEffect.same"]
  );
  assert.equal(checkDCModifier(buildModifierTree(changes).tree, { ability: "int" }).total, 2);
});

test("F1: when an effect has no uuid, then its id is used", () => {
  assert.equal(
    changesFromEffects([{ id: "e1", changes: [{ key: "system.mod.dc.all", value: 1 }] }])[0]
      .sourceId,
    "e1"
  );
});

test("F2: when one effect has two changes on the same target, then they add, in the tree and on the check", () => {
  const mod = tree(
    { target: "dc.physical", value: 2, sourceId: "e" },
    { target: "dc.physical", value: 2, sourceId: "e" }
  );
  assert.equal(mod.dc.physical, 4);
  assert.equal(checkDCModifier(mod, { skill: "melee" }).total, 4);
});

test("F2: when one effect sums +4 on physical and +2 on ranged, then a Shooting check takes +4 once", () => {
  const mod = tree(
    { target: "dc.physical", value: 2, sourceId: "e" },
    { target: "dc.physical", value: 2, sourceId: "e" },
    { target: "dc.ranged", value: 2, sourceId: "e" }
  );
  assert.equal(checkDCModifier(mod, { skill: "shooting", isAttack: true }).total, 4);
});
