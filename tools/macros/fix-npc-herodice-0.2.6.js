/**
 * Storyform 0.2.6 upgrade macro: fix NPC Hero Dice (one-off, GM only).
 *
 * WHY
 *   Before 0.2.6, new NPCs were created with Hero Dice 5/0 (value 5, max 0),
 *   so the roll dialog offered dice the NPC should not have. 0.2.6 fixes the
 *   default for NEW NPCs; this macro fixes NPCs that already exist.
 *
 * WHAT IT DOES
 *   For every NPC actor in the world, and every unlinked NPC token in every
 *   scene, where Hero Dice value is greater than max, it sets value = max.
 *   - A normal NPC (max 0) becomes 0/0.
 *   - A Boss you gave a pool (e.g. max 3) keeps up to that pool.
 *   - Player characters are never touched (they keep their 5).
 *   - Running it again changes nothing and reports 0 (safe to repeat).
 *   - Locked compendium packs are not changed.
 *
 * HOW TO USE
 *   1. Back up your world (or test on a copy first).
 *   2. Log in as a GM. Create a Script macro, paste this whole file, run it.
 *   3. A notification and a console line report how many were changed.
 */
(async () => {
  if (!game.user.isGM) {
    ui.notifications.warn("Storyform: only a GM can run this macro.");
    return;
  }

  /** Build the update for an NPC whose Hero Dice exceed the pool, or null. */
  const heroDiceFix = (actor) => {
    if (actor?.type !== "npc") return null;
    const heroDice = actor.system.attributes?.herodice;
    if (!heroDice || heroDice.value <= heroDice.max) return null;
    return { "system.attributes.herodice.value": heroDice.max };
  };

  let worldActorsFixed = 0;
  for (const actor of game.actors) {
    const update = heroDiceFix(actor);
    if (!update) continue;
    await actor.update(update);
    worldActorsFixed += 1;
  }

  // Unlinked tokens keep their own copy of the actor data (a delta), so the
  // world-actor fix above does not reach them.
  let unlinkedTokensFixed = 0;
  for (const scene of game.scenes) {
    for (const token of scene.tokens) {
      if (token.actorLink) continue;
      const update = heroDiceFix(token.actor);
      if (!update) continue;
      await token.actor.update(update);
      unlinkedTokensFixed += 1;
    }
  }

  const summary = `Storyform: fixed Hero Dice on ${worldActorsFixed} NPC actor(s) `
    + `and ${unlinkedTokensFixed} unlinked NPC token(s).`;
  console.log(summary);
  ui.notifications.info(summary);
})();
