/**
 * Data-model glue for the modifier pipeline (S1-07, E08a). Character and NPC data models call these
 * from `prepareBaseData` / `prepareDerivedData`; the math lives in module/rules/modifiers.mjs.
 * Derived only: nothing here is stored or written to the database.
 */
import { buildModifierTree, changesFromEffects } from "../rules/modifiers.mjs";

/**
 * Give the actor a neutral `system.mod` tree before Active Effects apply, so Foundry's own
 * application of `system.mod.*` changes lands on numbers rather than on undefined.
 * @param {foundry.abstract.TypeDataModel} system  The actor's system data.
 */
export function prepareModifierBase(system) {
  system.mod = buildModifierTree([]).tree;
}

/**
 * Rebuild `system.mod` from the actor's applied Active Effects, with per-source detail.
 * Replaces whatever Foundry's default change application wrote, because each target has a fixed
 * merge rule (docs/ACTIVE_EFFECTS.md) and the rolls need the sources.
 * @param {foundry.abstract.TypeDataModel} system  The actor's system data.
 * @returns {object} The tree, also stored on `system.mod`.
 */
export function prepareModifierTree(system) {
  const effects = system.parent?.appliedEffects ?? [];
  system.mod = buildModifierTree(changesFromEffects(effects)).tree;
  return system.mod;
}
