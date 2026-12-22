/**
 * World migration runner (S1-06, E07). Runs once per data version, on `ready`, for the active GM
 * only. Plans with the pure planner (plan.mjs) over the raw stored data and writes the updates.
 * Read-time safety for documents the runner can't reach (locked compendia, imports) comes from
 * each data model's `static migrateData()`.
 */
import { SYSTEM_ID } from "../constants.mjs";
import { SETTINGS } from "../settings.mjs";
import { log } from "../utility/utility.mjs";
import {
  CONFIRM_ACTION,
  CURRENT_SCHEMA_VERSION,
  isMigrationConfirmed,
  migrationDecision,
  pendingSteps,
  planWorldStep
} from "./plan.mjs";

/**
 * Update options for every migration write.
 * `diff: false` sends the `-=` deletion even though the document's in-memory source no longer has
 * the legacy key (`migrateData()` already removed it when the document loaded).
 */
const WRITE_OPTIONS = Object.freeze({ diff: false, render: false, storyformMigration: true });

/** Document types whose compendia can hold Storyform items. */
const PACK_TYPES = Object.freeze(["Item", "Actor"]);

/**
 * Offer pending migrations to the GM. Call from the `ready` hook.
 * Only the active GM is asked (never players, and never two GMs at once). Nothing changes unless
 * the GM picks "Update now"; "Not now" or closing the dialog leaves the world untouched and the
 * question comes back on the next load.
 * @returns {Promise<void>}
 */
export async function migrateWorldIfNeeded() {
  if (!game.user.isGM || !game.users.activeGM?.isSelf) return;
  const storedVersion = game.settings.get(SYSTEM_ID, SETTINGS.schemaVersion);
  const isEmptyWorld = game.actors.size === 0 && game.items.size === 0;
  const decision = migrationDecision(storedVersion, { isEmptyWorld });
  if (decision === "none") return;
  if (decision === "stamp") {
    // A new world has nothing to migrate; don't ask (S1-06 review, minor 1).
    await game.settings.set(SYSTEM_ID, SETTINGS.schemaVersion, CURRENT_SCHEMA_VERSION);
    return;
  }
  if (decision === "newer") {
    ui.notifications.warn(
      game.i18n.format("STORYFORM.Migration.NewerWorld", {
        stored: storedVersion,
        current: CURRENT_SCHEMA_VERSION
      }),
      { permanent: true }
    );
    return;
  }
  if (!(await confirmMigration(storedVersion))) {
    log(`Migration from schema ${storedVersion} postponed by the GM`);
    return;
  }
  await migrateWorld(storedVersion);
}

/**
 * Ask the GM whether to update world data now.
 * @param {number} storedVersion
 * @returns {Promise<boolean>} True only for "Update now".
 */
async function confirmMigration(storedVersion) {
  const { DialogV2 } = foundry.applications.api;
  const content = `<p>${game.i18n.format("STORYFORM.Migration.Prompt.Content", {
    from: storedVersion,
    to: CURRENT_SCHEMA_VERSION
  })}</p><p><strong>${game.i18n.localize("STORYFORM.Migration.Prompt.Backup")}</strong></p>`;
  const result = await DialogV2.wait({
    window: { title: game.i18n.localize("STORYFORM.Migration.Prompt.Title") },
    content,
    // Closing the window resolves to null (no) instead of throwing.
    rejectClose: false,
    buttons: [
      {
        action: CONFIRM_ACTION,
        label: game.i18n.localize("STORYFORM.Migration.Prompt.Update"),
        icon: "fa-solid fa-database"
      },
      {
        action: "later",
        label: game.i18n.localize("STORYFORM.Migration.Prompt.Later"),
        default: true
      }
    ]
  });
  return isMigrationConfirmed(result);
}

/**
 * Migrate world documents, unlocked compendia and unlinked tokens from `fromVersion` to the
 * current schema version, then record the new version. Safe to run again: steps are idempotent,
 * so a second run rewrites the same values and changes no data. Exposed as `game.storyform.migrateWorld()` for re-runs
 * (e.g. after unlocking a compendium).
 * @param {number} [fromVersion=0]  Version to migrate from; 0 re-checks every step.
 * @returns {Promise<object>} The counts reported to the GM.
 */
export async function migrateWorld(fromVersion = 0) {
  if (!game.user.isGM) throw new Error("Storyform | Only a GM can migrate world data.");
  ui.notifications.info(
    game.i18n.format("STORYFORM.Migration.Start", { version: CURRENT_SCHEMA_VERSION })
  );

  // origins: race/class/background items written; items/actors/tokens/packs: where they live.
  const counts = {
    origins: 0,
    items: 0,
    actors: 0,
    tokens: 0,
    packs: 0,
    lockedPacks: 0,
    failures: 0
  };
  counts.lockedPacks = game.packs.filter(
    (pack) => PACK_TYPES.includes(pack.documentName) && pack.locked
  ).length;
  for (const step of pendingSteps(fromVersion)) {
    log(`Migration step ${step.version} (${step.id}) starting`);
    await migrateWorldDocuments(step, counts);
    await migrateCompendia(step, counts);
  }

  // Not behind the debug setting: the GM may need these numbers to report a problem.
  console.warn("Storyform | Migration finished", counts);
  reportResult(counts);
  if (counts.failures === 0) {
    await game.settings.set(SYSTEM_ID, SETTINGS.schemaVersion, CURRENT_SCHEMA_VERSION);
  }
  return counts;
}

/**
 * Run one write and count a failure instead of stopping the migration.
 * @param {string} label         What is being written, for the console.
 * @param {Function} write       Async function performing the write.
 * @param {object} counts
 * @returns {Promise<boolean>}   Whether the write succeeded.
 */
async function tryWrite(label, write, counts) {
  try {
    await write();
    return true;
  } catch (error) {
    counts.failures += 1;
    console.error(`Storyform | Migration failed for ${label}`, error);
    return false;
  }
}

/**
 * Sources of the loaded world documents, in `game.data` shape, for the planner. These have been
 * through `migrateData()`, which is fine: the step writes every origin item regardless (M1).
 * @returns {{items: object[], actors: object[], scenes: object[]}}
 */
function worldSources() {
  return {
    items: game.items.map((item) => item._source),
    actors: game.actors.map(actorSource),
    scenes: game.scenes.map((scene) => ({
      _id: scene.id,
      tokens: scene.tokens.map((token) => ({
        _id: token.id,
        actorLink: token.actorLink,
        // ActorDelta owns only the items stored in the delta; base-actor items are migrated
        // through the world actor.
        delta: { items: token.delta?.items?.map((item) => item._source) ?? [] }
      }))
    }))
  };
}

/**
 * An actor's id and embedded item sources.
 * @param {Actor} actor
 * @returns {{_id: string, items: object[]}}
 */
function actorSource(actor) {
  return { _id: actor.id, items: actor.items.map((item) => item._source) };
}

/**
 * Migrate world Items, world Actors' items and unlinked tokens' delta items.
 * @param {object} step
 * @param {object} counts  Mutated.
 */
async function migrateWorldDocuments(step, counts) {
  const plan = planWorldStep(step, worldSources());

  if (plan.items.length > 0) {
    const ok = await tryWrite(
      "world items",
      () => Item.implementation.updateDocuments(plan.items, WRITE_OPTIONS),
      counts
    );
    if (ok) {
      counts.items += plan.items.length;
      counts.origins += plan.items.length;
    }
  }

  for (const { actorId, updates } of plan.actors) {
    const actor = game.actors.get(actorId);
    if (!actor) continue;
    const ok = await tryWrite(
      `actor ${actor.name} (${actorId})`,
      () => actor.updateEmbeddedDocuments("Item", updates, WRITE_OPTIONS),
      counts
    );
    if (ok) {
      counts.actors += 1;
      counts.origins += updates.length;
    }
  }

  for (const { sceneId, tokenId, updates } of plan.tokens) {
    const token = game.scenes.get(sceneId)?.tokens.get(tokenId);
    if (!token?.delta) continue;
    const ok = await tryWrite(
      `token ${token.name} (${sceneId}.${tokenId})`,
      () => token.delta.updateEmbeddedDocuments("Item", updates, WRITE_OPTIONS),
      counts
    );
    if (ok) {
      counts.tokens += 1;
      counts.origins += updates.length;
    }
  }
}

/**
 * Migrate unlocked Item and Actor compendia. Locked ones are skipped (counted once in
 * `migrateWorld`); their documents still read correctly through `migrateData()`.
 * Plans from the compendium index, which holds the stored fields as they are in the database.
 * @param {object} step
 * @param {object} counts  Mutated.
 */
async function migrateCompendia(step, counts) {
  for (const pack of game.packs) {
    if (!PACK_TYPES.includes(pack.documentName) || pack.locked) continue;
    const changed =
      pack.documentName === "Item"
        ? await migrateItemPack(step, pack, counts)
        : await migrateActorPack(step, pack, counts);
    if (changed) counts.packs += 1;
  }
}

/**
 * Migrate an unlocked Item compendium. Loads the documents (not the index), so the write does not
 * depend on what the index projection returns.
 * @param {object} step
 * @param {CompendiumCollection} pack
 * @param {object} counts
 * @returns {Promise<boolean>} Whether anything in the pack was written.
 */
async function migrateItemPack(step, pack, counts) {
  const documents = await pack.getDocuments();
  const plan = planWorldStep(step, { items: documents.map((item) => item._source) });
  if (plan.items.length === 0) return false;
  const ok = await tryWrite(
    `compendium ${pack.collection}`,
    () =>
      Item.implementation.updateDocuments(plan.items, { ...WRITE_OPTIONS, pack: pack.collection }),
    counts
  );
  if (ok) counts.origins += plan.items.length;
  log(`Migration: compendium ${pack.collection}: ${plan.items.length} origin items written`);
  return ok;
}

/**
 * Migrate the embedded origin items of actors in an unlocked Actor compendium.
 * First live run is the PO's Session 2 (S1-06 review M2); the per-pack line below is always
 * printed so a skipped pack is visible.
 * @param {object} step
 * @param {CompendiumCollection} pack
 * @param {object} counts
 * @returns {Promise<boolean>} Whether anything in the pack was written.
 */
async function migrateActorPack(step, pack, counts) {
  const documents = await pack.getDocuments();
  const plan = planWorldStep(step, { actors: documents.map(actorSource) });
  let written = 0;
  for (const { actorId, updates } of plan.actors) {
    const actor = documents.find((document) => document.id === actorId);
    if (!actor) continue;
    const ok = await tryWrite(
      `compendium actor ${pack.collection}.${actorId}`,
      () => actor.updateEmbeddedDocuments("Item", updates, WRITE_OPTIONS),
      counts
    );
    if (ok) written += updates.length;
  }
  counts.origins += written;
  console.warn(
    `Storyform | Migration: actor compendium ${pack.collection}: ${documents.length} actors, ` +
      `${written} embedded origin items written`
  );
  return written > 0;
}

/**
 * Tell the GM what happened.
 * @param {object} counts
 */
function reportResult(counts) {
  const version = CURRENT_SCHEMA_VERSION;
  if (counts.origins === 0 && counts.failures === 0) {
    ui.notifications.info(game.i18n.format("STORYFORM.Migration.NothingToDo", { version }));
  } else if (counts.origins > 0) {
    ui.notifications.info(
      game.i18n.format("STORYFORM.Migration.Complete", { version, ...counts }),
      {
        permanent: true
      }
    );
  }
  if (counts.lockedPacks > 0) {
    ui.notifications.warn(
      game.i18n.format("STORYFORM.Migration.LockedPacks", { count: counts.lockedPacks })
    );
  }
  if (counts.failures > 0) {
    ui.notifications.error(
      game.i18n.format("STORYFORM.Migration.Failed", { count: counts.failures }),
      {
        permanent: true
      }
    );
  }
}
