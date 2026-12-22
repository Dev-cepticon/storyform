/**
 * Migration registry and planner (S1-06, E07). Pure: turns raw world data into a list of
 * database updates without touching Foundry, so the plan can be unit-tested in Node on a world
 * JSON fixture. `runner.mjs` applies the plan inside Foundry.
 */
import { planItemUpdate } from "./once-per-round.mjs";

/**
 * Every migration step, oldest first. A step plans updates for Item sources; actors and token
 * deltas are covered through their embedded items. Each step must be idempotent: applying its
 * plan to already-migrated data must not change that data.
 * @type {ReadonlyArray<{version: number, id: string, planItemUpdate: Function}>}
 */
export const MIGRATION_STEPS = Object.freeze([
  Object.freeze({ version: 1, id: "oncePerRound", planItemUpdate })
]);

/** The schema version this code writes. A world at this version needs no migration. */
export const CURRENT_SCHEMA_VERSION = MIGRATION_STEPS.at(-1).version;

/** Action id of the confirmation dialog's "Update now" button. */
export const CONFIRM_ACTION = "update";

/**
 * What the runner should do for a world at `storedVersion`.
 * @param {number} storedVersion  The world's `schemaVersion` setting.
 * @param {object} [options]
 * @param {number} [options.currentVersion=CURRENT_SCHEMA_VERSION]
 * @param {boolean} [options.isEmptyWorld=false]  The world has no actors and no items.
 * @returns {"none"|"stamp"|"prompt"|"newer"}  `none`: up to date; `stamp`: an empty world, so
 *   record the current version without asking; `prompt`: ask the GM to migrate; `newer`: the
 *   world was saved by a newer system, so warn and change nothing.
 */
export function migrationDecision(
  storedVersion,
  { currentVersion = CURRENT_SCHEMA_VERSION, isEmptyWorld = false } = {}
) {
  if (storedVersion === currentVersion) return "none";
  if (Number.isInteger(storedVersion) && storedVersion > currentVersion) return "newer";
  return isEmptyWorld ? "stamp" : "prompt";
}

/**
 * Whether the confirmation dialog's result means "migrate now".
 * Only the exact "Update now" action counts. Foundry v13's `DialogV2.wait` resolves a button
 * without a callback to its action string ("later") and a closed window to `null` (with
 * `rejectClose: false`); both, and anything unexpected, mean no.
 * @param {*} dialogResult
 * @returns {boolean}
 */
export function isMigrationConfirmed(dialogResult) {
  return dialogResult === CONFIRM_ACTION;
}

/**
 * Steps a world at `storedVersion` still needs.
 * @param {number} storedVersion  The world's `schemaVersion` setting (0 = never migrated).
 * @returns {object[]}
 */
export function pendingSteps(storedVersion) {
  return MIGRATION_STEPS.filter((step) => step.version > storedVersion);
}

/**
 * Plan one step over world data (sources from the loaded documents; see runner.mjs).
 * @param {{planItemUpdate: Function}} step
 * @param {object} worldData             Item, actor and scene sources in `game.data` shape.
 * @param {object[]} [worldData.items]   World Item sources.
 * @param {object[]} [worldData.actors]  World Actor sources, with embedded `items`.
 * @param {object[]} [worldData.scenes]  Scene sources, with `tokens[].delta.items`.
 * @returns {{items: object[], itemEntries: number, actors: object[], tokens: object[], entries: number}}
 *   `items`: world item updates, carrying `itemEntries` once-per-round entries; `actors`:
 *   `{ actorId, updates, entries }`; `tokens`: `{ sceneId, tokenId, updates, entries }` for
 *   unlinked tokens' delta items; `entries`: all once-per-round entries written.
 */
export function planWorldStep(step, { items = [], actors = [], scenes = [] } = {}) {
  const plan = { items: [], itemEntries: 0, actors: [], tokens: [], entries: 0 };

  for (const itemSource of items) {
    const result = step.planItemUpdate(itemSource);
    if (!result) continue;
    plan.items.push(result.update);
    plan.itemEntries += result.entries;
  }
  plan.entries += plan.itemEntries;

  for (const actorSource of actors) {
    const { updates, entries } = planEmbedded(step, actorSource.items);
    if (updates.length === 0) continue;
    plan.actors.push({ actorId: actorSource._id, updates, entries });
    plan.entries += entries;
  }

  for (const sceneSource of scenes) {
    for (const tokenSource of sceneSource.tokens ?? []) {
      // Linked tokens use the world actor, which is migrated above.
      if (tokenSource.actorLink) continue;
      const { updates, entries } = planEmbedded(step, tokenSource.delta?.items);
      if (updates.length === 0) continue;
      plan.tokens.push({ sceneId: sceneSource._id, tokenId: tokenSource._id, updates, entries });
      plan.entries += entries;
    }
  }
  return plan;
}

/**
 * Plan a step over a list of embedded item sources.
 * @param {{planItemUpdate: Function}} step
 * @param {object[]} [itemSources]
 * @returns {{updates: object[], entries: number}}
 */
function planEmbedded(step, itemSources) {
  const updates = [];
  let entries = 0;
  for (const itemSource of itemSources ?? []) {
    const result = step.planItemUpdate(itemSource);
    if (!result) continue;
    updates.push(result.update);
    entries += result.entries;
  }
  return { updates, entries };
}

/**
 * Count the item writes in a plan (world items + actor items + token-delta items).
 * @param {{items: object[], actors: object[], tokens: object[]}} plan
 * @returns {number}
 */
export function countWrites(plan) {
  const embedded = [...plan.actors, ...plan.tokens].reduce(
    (sum, entry) => sum + entry.updates.length,
    0
  );
  return plan.items.length + embedded;
}

/**
 * Apply planned item updates to plain sources, the way the database would. Used by the Node
 * tests to prove a second run changes nothing; never used on live data.
 * @param {object} itemSource  Mutated in place.
 * @param {object} update      `{ _id, "system.key": value, "system.-=key": null }`.
 * @returns {object} The same source.
 */
export function applyItemUpdate(itemSource, update) {
  for (const [path, value] of Object.entries(update)) {
    if (path === "_id") continue;
    const [root, key] = path.split(".");
    if (key.startsWith("-=")) delete itemSource[root][key.slice(2)];
    else itemSource[root][key] = value;
  }
  return itemSource;
}
