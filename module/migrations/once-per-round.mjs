/**
 * Migration step 1 (S1-06, E07): rename the origin field `oncePerturn` to `oncePerRound`.
 *
 * Ruling R-09 turned "once per turn" into "once per round"; the PO approved a single rename with
 * no intermediate `oncePerTurn` name. Pure functions over plain source objects (no Foundry
 * globals), shared by the data models' read-time `migrateData()` and the world migration runner,
 * and unit-tested in tests/unit/migrations.test.mjs.
 */
import { ORIGIN_TYPES } from "../constants.mjs";

/** The 0.2.x field name. Kept only here, so it can be found and removed later. */
export const LEGACY_KEY = "oncePerturn";

/** The field name from schema version 1. */
export const CURRENT_KEY = "oncePerRound";

/**
 * Pick the entries the migrated field should hold. A non-empty new field wins (someone already
 * saved data under the new name); otherwise the legacy entries move over.
 * @param {object} system  An origin item's `system` source.
 * @returns {object[]}
 */
function mergedEntries(system) {
  const current = Array.isArray(system[CURRENT_KEY]) ? system[CURRENT_KEY] : [];
  const legacy = Array.isArray(system[LEGACY_KEY]) ? system[LEGACY_KEY] : [];
  return current.length > 0 ? current : legacy;
}

/**
 * Read-time migration for an origin item's `system` source, for `TypeDataModel.migrateData()`.
 * Mutates and returns `system`, as `migrateData` expects. Safe to call on any source: one without
 * the legacy key is returned unchanged.
 * @param {object} system  The `system` source of a race, class or background.
 * @returns {object} The same object, with `oncePerRound` set and `oncePerturn` removed.
 */
export function migrateOriginSystemSource(system) {
  if (!system || typeof system !== "object" || !(LEGACY_KEY in system)) return system;
  system[CURRENT_KEY] = mergedEntries(system);
  delete system[LEGACY_KEY];
  return system;
}

/**
 * Plan the database write for one Item source (world, embedded or compendium).
 *
 * Every race, class and background gets a write, whether or not its source still shows the legacy
 * key: Foundry runs `migrateData()` on a source in place when it builds the document, so the
 * in-memory source usually no longer shows `oncePerturn` even though the database still holds it
 * (S1-06 review M1). Writing the current entries and deleting the legacy key (v13 `-=` update key)
 * is harmless when the key is already gone, and leaves the database clean either way.
 *
 * @param {object} itemSource  Item source (`{ _id, type, system }`), raw or already migrated.
 * @returns {{update: object, entries: number}|null}  The update (with `_id`, the new field and a
 *   `-=` deletion of the legacy key) and the number of entries it carries; `null` for items that
 *   are not origins.
 */
export function planItemUpdate(itemSource) {
  if (!ORIGIN_TYPES.includes(itemSource?.type)) return null;
  const system =
    itemSource.system && typeof itemSource.system === "object" ? itemSource.system : {};
  const entries = mergedEntries(system);
  return {
    update: {
      _id: itemSource._id,
      [`system.${CURRENT_KEY}`]: structuredClone(entries),
      [`system.-=${LEGACY_KEY}`]: null
    },
    entries: entries.length
  };
}
