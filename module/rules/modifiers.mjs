/**
 * Pure modifier pipeline (S1-07, E08a): turns modifier changes from Active Effects (and later
 * perks and items) into the derived `system.mod` tree, and answers "what DC change applies to this
 * check?". No Foundry globals; the data models collect the changes and call in here.
 * Unit-tested in tests/unit/rules-modifiers.test.mjs.
 *
 * Interface: docs/SCHEMA.md §8 (contract v1, S1-10). Each target has one fixed merge rule; the
 * Active Effect change mode an author picks does not alter it.
 */
import { RULES, SKILL_ABILITY } from "../constants.mjs";

/** Prefix of an Active Effect change key that feeds the pipeline: `system.mod.<target>`. */
export const MOD_KEY_PREFIX = "system.mod.";

/**
 * How several sources combine on one target (SCHEMA.md §8):
 * `add` sums, `multiply` multiplies (R-45: halvings stack), `lowest` keeps the lowest `set`
 * value, `any` is true when any source is true, `formulas` collects dice formulas.
 */
export const MERGE = Object.freeze({
  add: "add",
  multiply: "multiply",
  lowest: "lowest",
  any: "any",
  formulas: "formulas"
});

/** Every modifier target, with its merge rule and neutral value. Keys match SCHEMA.md §8. */
export const MODIFIER_TARGETS = Object.freeze({
  "dc.all": Object.freeze({ merge: MERGE.add, neutral: 0 }),
  "dc.physical": Object.freeze({ merge: MERGE.add, neutral: 0 }),
  "dc.ranged": Object.freeze({ merge: MERGE.add, neutral: 0 }),
  "dc.attack": Object.freeze({ merge: MERGE.add, neutral: 0 }),
  "dc.strength": Object.freeze({ merge: MERGE.add, neutral: 0 }),
  "dc.againstTarget": Object.freeze({ merge: MERGE.add, neutral: 0 }),
  "speed.multiplier": Object.freeze({ merge: MERGE.multiply, neutral: 1 }),
  "speed.set": Object.freeze({ merge: MERGE.lowest, neutral: null }),
  "actions.delta": Object.freeze({ merge: MERGE.add, neutral: 0 }),
  "actions.set": Object.freeze({ merge: MERGE.lowest, neutral: null }),
  "reaction.lost": Object.freeze({ merge: MERGE.any, neutral: false }),
  "heroDice.blocked": Object.freeze({ merge: MERGE.any, neutral: false }),
  "damageDealt.multiplier": Object.freeze({ merge: MERGE.multiply, neutral: 1 }),
  "damageTaken.bonusFormula": Object.freeze({ merge: MERGE.formulas, neutral: Object.freeze([]) })
});

/** Abilities whose checks and skills count as "physical" (SCHEMA.md §8, Mara S1-10 Q1). */
const PHYSICAL_ABILITIES = Object.freeze(["str", "dex"]);

/**
 * The Active Effect change key for a target.
 * @param {string} target  A key of MODIFIER_TARGETS.
 * @returns {string} e.g. "system.mod.dc.physical"
 * @throws {RangeError} For an unknown target.
 */
export function changeKeyFor(target) {
  if (!(target in MODIFIER_TARGETS)) throw new RangeError(`Unknown modifier target "${target}"`);
  return MOD_KEY_PREFIX + target;
}

/**
 * The target named by an Active Effect change key, or null if the key isn't a pipeline key.
 * @param {string} key  e.g. "system.mod.dc.all"
 * @returns {string|null}
 */
export function targetFromChangeKey(key) {
  if (typeof key !== "string" || !key.startsWith(MOD_KEY_PREFIX)) return null;
  const target = key.slice(MOD_KEY_PREFIX.length);
  return target in MODIFIER_TARGETS ? target : null;
}

/**
 * Turn a raw change value (Active Effect values are strings) into the target's type.
 * @param {string} target
 * @param {*} raw
 * @returns {number|boolean|string|null} null when the value can't be used.
 */
function castValue(target, raw) {
  const { merge } = MODIFIER_TARGETS[target];
  if (merge === MERGE.any) return raw === true || raw === "true" || raw === 1 || raw === "1";
  if (merge === MERGE.formulas) return typeof raw === "string" && raw.trim() !== "" ? raw.trim() : null;
  const number = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(number)) return null;
  // Additive DC/action changes and `set` values are whole numbers; multipliers may be fractions.
  if (merge === MERGE.multiply) return number;
  return Number.isInteger(number) ? number : null;
}

/** A fresh tree with every target at its neutral value, and no sources. */
function neutralTree() {
  const tree = { sources: {} };
  for (const [target, { neutral }] of Object.entries(MODIFIER_TARGETS)) {
    setPath(tree, target, Array.isArray(neutral) ? [] : neutral);
    tree.sources[target] = [];
  }
  return tree;
}

/**
 * Set `tree.a.b = value` for the path "a.b".
 * @param {object} tree
 * @param {string} path
 * @param {*} value
 */
function setPath(tree, path, value) {
  const parts = path.split(".");
  let node = tree;
  for (const part of parts.slice(0, -1)) node = node[part] ??= {};
  node[parts.at(-1)] = value;
}

/**
 * Read `tree.a.b` for the path "a.b".
 * @param {object} tree
 * @param {string} path
 * @returns {*}
 */
export function getModifier(tree, path) {
  return path.split(".").reduce((node, part) => node?.[part], tree);
}

/**
 * Collect pipeline changes from Active Effects (Foundry's `actor.appliedEffects`, or plain objects
 * of the same shape). Only changes whose key is `system.mod.<known target>` are kept.
 * @param {Iterable<{uuid?: string, id?: string, name?: string, changes?: Array<{key: string, value: *}>}>} effects
 * @returns {Array<{target: string, value: *, sourceId: string|null, label: string}>}
 */
export function changesFromEffects(effects = []) {
  const changes = [];
  for (const effect of effects ?? []) {
    for (const change of effect?.changes ?? []) {
      const target = targetFromChangeKey(change?.key);
      if (!target) continue;
      // uuid, not id: with legacyTransferral off, applied effects come from the actor and from
      // several items, and ids are only unique per parent (S1-07 review F1).
      const sourceId = effect.uuid ?? effect.id ?? null;
      changes.push({ target, value: change.value, sourceId, label: effect.name ?? "" });
    }
  }
  return changes;
}

/**
 * Build the derived modifier tree from a list of changes.
 *
 * Shape: one leaf per target (`tree.dc.physical`, `tree.speed.multiplier`, …) holding the merged
 * value, plus `tree.sources[target]` = `[{ id, label, value }]`. The source list lets a roll apply
 * "one status at most once per check" and name the reasons (S1-10 review, K2).
 *
 * @param {Array<{target: string, value: *, sourceId?: string, label?: string}>} [changes=[]]
 *   Unknown targets and unusable values are skipped and reported in `ignored`.
 * @returns {{tree: object, ignored: object[]}}
 */
export function buildModifierTree(changes = []) {
  const tree = neutralTree();
  const ignored = [];
  for (const change of changes) {
    const target = change?.target;
    if (!(target in MODIFIER_TARGETS)) {
      ignored.push(change);
      continue;
    }
    const value = castValue(target, change.value);
    if (value === null) {
      ignored.push(change);
      continue;
    }
    tree.sources[target].push({ id: change.sourceId ?? null, label: change.label ?? "", value });
    setPath(tree, target, mergeValue(target, getModifier(tree, target), value));
  }
  return { tree, ignored };
}

/**
 * Merge one value into a target's current value by the target's rule.
 * @param {string} target
 * @param {*} current
 * @param {*} value
 * @returns {*}
 */
function mergeValue(target, current, value) {
  switch (MODIFIER_TARGETS[target].merge) {
    case MERGE.add:
      return current + value;
    case MERGE.multiply:
      return current * value;
    case MERGE.lowest:
      return current === null ? value : Math.min(current, value);
    case MERGE.any:
      return current || value;
    case MERGE.formulas:
      return [...current, value];
    default:
      throw new RangeError(`No merge rule for ${target}`);
  }
}

/**
 * Targets whose DC change applies to a check.
 * @param {object} check
 * @param {string} [check.ability]   Governing ability key ("str", "dex", …). Derived from `skill`
 *   when omitted.
 * @param {string} [check.skill]     Skill key, for skill checks and attacks.
 * @param {boolean} [check.isAttack=false]
 * @param {boolean} [check.isRanged=false]  Ranged attack or Shooting check.
 * @returns {string[]}
 */
export function dcTargetsForCheck({ ability, skill, isAttack = false, isRanged = false } = {}) {
  const governing = ability ?? SKILL_ABILITY[skill];
  const targets = ["dc.all"];
  if (PHYSICAL_ABILITIES.includes(governing)) targets.push("dc.physical");
  if (governing === "str") targets.push("dc.strength");
  if (isRanged || skill === "shooting") targets.push("dc.ranged");
  if (isAttack) targets.push("dc.attack");
  return targets;
}

/**
 * The DC change an actor's own modifiers add to one of its checks.
 *
 * Sums every matching target, but counts each source at most once (SCHEMA.md §8: one status
 * applies at most once to a given check). Within one target, a source's changes are summed first,
 * matching the tree (S1-07 review F2); then, when one source matches several targets, its total
 * with the largest magnitude is used. Changes without a source id are counted individually.
 * Not included: the GM's Difficulty (capped, R-12), the multi-attack penalty (on top, R-44) and
 * the target's `dc.againstTarget` (read from the target at roll time).
 *
 * @param {object} tree   A tree from {@link buildModifierTree}.
 * @param {object} check  See {@link dcTargetsForCheck}.
 * @returns {{total: number, reasons: Array<{id: string|null, label: string, value: number}>}}
 */
export function checkDCModifier(tree, check) {
  const bySource = new Map();
  const reasons = [];
  for (const target of dcTargetsForCheck(check)) {
    // Sum each source's changes on this target first.
    const perTarget = new Map();
    for (const source of tree.sources?.[target] ?? []) {
      if (source.id === null) {
        reasons.push(source);
        continue;
      }
      const sum = perTarget.get(source.id);
      perTarget.set(source.id, sum ? { ...sum, value: sum.value + source.value } : { ...source });
    }
    // Then keep each source's largest-magnitude target total.
    for (const [id, total] of perTarget) {
      const previous = bySource.get(id);
      if (!previous || Math.abs(total.value) > Math.abs(previous.value)) bySource.set(id, total);
    }
  }
  reasons.push(...bySource.values());
  return { total: reasons.reduce((sum, reason) => sum + reason.value, 0), reasons };
}

/**
 * Speed after modifiers: a `speed.set` wins; otherwise multipliers apply in full (R-45: two
 * halvings give a quarter) and the result is rounded down once.
 * @param {number} baseSpeed  Squares per Move before modifiers.
 * @param {object} tree
 * @returns {number} The base speed unchanged if it isn't a number.
 */
export function effectiveSpeed(baseSpeed, tree) {
  if (!Number.isFinite(baseSpeed)) return baseSpeed;
  const set = getModifier(tree, "speed.set");
  if (set !== null && set !== undefined) return Math.max(0, set);
  return Math.max(0, Math.floor(baseSpeed * getModifier(tree, "speed.multiplier")));
}

/**
 * Actions available this turn: `actions.set` wins; otherwise the base plus `actions.delta`.
 * @param {object} tree
 * @param {number} [baseActions=RULES.actionsPerTurn]
 * @returns {number}
 */
export function effectiveActions(tree, baseActions = RULES.actionsPerTurn) {
  const set = getModifier(tree, "actions.set");
  if (set !== null && set !== undefined) return Math.max(0, set);
  return Math.max(0, baseActions + getModifier(tree, "actions.delta"));
}
