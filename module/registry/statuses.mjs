/**
 * Status effect registry (schema contract v1, docs/SCHEMA.md §8): stable ids, expiry, how each
 * status clears, and its mechanical effects as abstract modifier targets. Plain frozen data,
 * no Foundry globals. The effects become ActiveEffect changes once the modifier pipeline
 * (E08a) defines its change keys; the token HUD list (CONFIG.statusEffects) is built from this
 * registry in E27. Mechanics are public data (D-23); no rules text (D-22).
 * Speed multipliers stack: two halving statuses give a quarter, rounded down once (R-45; E08a).
 */

/**
 * When a status ends by itself.
 * - `endOfTurn` / `endOfNextTurn`: the affected creature's turn.
 * - `rounds`: after `rounds` rounds.
 * - `rest`: after a rest of `rest` kind ("short" or "full").
 * - `none`: only a clearing action, check or event ends it.
 */
export const EXPIRY_TYPES = Object.freeze(["endOfTurn", "endOfNextTurn", "rounds", "rest", "none"]);

/**
 * Ways a status can be cleared before it expires.
 * - `action`: 1 action by the target (or an ally when `byAlly`), optionally with a `skill`.
 * - `actionAndCheck`: 1 action plus a check with `skill` or `ability` (either listed one).
 * - `check`: a check with no action cost (`timing: "endOfTurn"` when it repeats each turn).
 * - `move`: the target spends a Move action.
 * - `healing`, `combatEnd`, `damageFromSource`: events.
 * - `treatment`: out-of-turn treatment with `skill` (e.g. field medicine).
 */
export const CLEAR_METHODS = Object.freeze([
  "action",
  "actionAndCheck",
  "check",
  "move",
  "healing",
  "combatEnd",
  "damageFromSource",
  "treatment"
]);

/**
 * Abstract modifier targets a status can change (docs/SCHEMA.md §8). E08a maps each to an
 * ActiveEffect change key on the derived `system.mod` tree.
 */
export const EFFECT_TARGETS = Object.freeze([
  "dc.all", // every d20 check the target makes
  "dc.physical", // checks using Strength or Dexterity and their skills
  "dc.ranged", // ranged attacks and Shooting checks
  "dc.attack", // attack rolls
  "dc.strength", // Strength checks and Strength skills ("physical force")
  "dc.againstTarget", // attacks made against the target
  "speed.multiplier",
  "speed.set",
  "actions.delta",
  "actions.set",
  "reaction.lost",
  "heroDice.blocked",
  "damageDealt.multiplier",
  "damageTaken.bonusFormula"
]);

/** How much of a status the system can apply by itself; the rest is left to the GM (D-18). */
export const AUTOMATION_LEVELS = Object.freeze(["full", "partial", "chatOnly"]);

/**
 * Build one frozen status record.
 * @param {string} id  Stable camelCase id (also the token HUD status id).
 * @param {object} definition
 * @returns {Readonly<object>}
 */
function status(
  id,
  { aliases = [], expiry, clearedBy = [], ongoingDamage = null, effects = [], automation }
) {
  const pascal = `${id.charAt(0).toUpperCase()}${id.slice(1)}`;
  return Object.freeze({
    id,
    label: `STORYFORM.Status.${pascal}`,
    aliases: Object.freeze([...aliases]),
    expiry: Object.freeze({ ...expiry }),
    clearedBy: Object.freeze(clearedBy.map((method) => Object.freeze({ ...method }))),
    ongoingDamage: ongoingDamage ? Object.freeze({ ...ongoingDamage }) : null,
    effects: Object.freeze(effects.map((effect) => Object.freeze({ ...effect }))),
    automation
  });
}

const NONE = { type: "none" };
const END_OF_NEXT_TURN = { type: "endOfNextTurn" };

/** Standard status effects (17, GM's Guide v0.1.2 file 12, R-22) plus `dead` (R-16). */
export const STATUSES = Object.freeze([
  status("bleeding", {
    aliases: ["burning"],
    expiry: NONE,
    clearedBy: [{ method: "action", byAlly: true, skill: "firstAid" }],
    // R-22: general DR does not reduce ongoing damage.
    ongoingDamage: { formula: "1d4", timing: "startOfTurn", ignoresDR: true },
    automation: "partial"
  }),
  status("prone", {
    expiry: NONE,
    clearedBy: [{ method: "action" }],
    effects: [
      { target: "dc.againstTarget", value: -2 },
      { target: "speed.multiplier", value: 0.5 }
    ],
    automation: "full"
  }),
  status("pinned", {
    aliases: ["grappled"],
    expiry: NONE,
    clearedBy: [{ method: "actionAndCheck", skill: "athletics" }],
    effects: [{ target: "speed.set", value: 0 }],
    automation: "full"
  }),
  status("stunned", {
    expiry: { type: "endOfTurn" },
    effects: [
      { target: "reaction.lost", value: true },
      { target: "actions.delta", value: -1 }
    ],
    automation: "full"
  }),
  status("imbalanced", {
    expiry: NONE,
    clearedBy: [{ method: "move" }],
    effects: [{ target: "dc.physical", value: 2 }],
    automation: "full"
  }),
  status("disoriented", {
    aliases: ["blinded"],
    expiry: END_OF_NEXT_TURN,
    // "Physical or ranged" checks: every ranged attack uses Shooting, a Dexterity skill, so
    // `dc.physical` already covers it. Adding `dc.ranged` too would count the status twice.
    effects: [{ target: "dc.physical", value: 2 }],
    automation: "full"
  }),
  status("rattled", {
    aliases: ["terrified"],
    expiry: END_OF_NEXT_TURN,
    clearedBy: [{ method: "check", ability: "cha" }],
    // Not moving closer to the source of fear is left to the GM.
    effects: [{ target: "dc.attack", value: 2 }],
    automation: "partial"
  }),
  status("vulnerable", {
    aliases: ["exposed"],
    expiry: END_OF_NEXT_TURN,
    effects: [{ target: "damageTaken.bonusFormula", value: "1d4" }],
    automation: "full"
  }),
  status("slowed", {
    aliases: ["hindered"],
    expiry: { type: "rounds", rounds: 1 },
    clearedBy: [{ method: "action" }],
    // Partial: the ban on bonus (free) movement is left to the GM.
    effects: [{ target: "speed.multiplier", value: 0.5 }],
    automation: "partial"
  }),
  status("poisoned", {
    aliases: ["toxic"],
    expiry: { type: "rounds", rounds: 3 },
    clearedBy: [{ method: "action", byAlly: true, skill: "firstAid" }],
    ongoingDamage: { formula: "1", timing: "startOfTurn", ignoresDR: true },
    effects: [{ target: "dc.physical", value: 1 }],
    automation: "partial"
  }),
  status("restrained", {
    aliases: ["bound"],
    expiry: NONE,
    clearedBy: [{ method: "actionAndCheck", skill: "athletics", ability: "str" }],
    effects: [
      { target: "speed.set", value: 0 },
      { target: "reaction.lost", value: true },
      { target: "dc.againstTarget", value: -2 }
    ],
    automation: "full"
  }),
  status("weakened", {
    aliases: ["enfeebled"],
    expiry: { type: "rest", rest: "short" },
    clearedBy: [{ method: "treatment", skill: "firstAid" }],
    effects: [
      { target: "damageDealt.multiplier", value: 0.5 },
      { target: "dc.strength", value: 2 }
    ],
    automation: "full"
  }),
  status("exhausted", {
    aliases: ["fatigued"],
    expiry: { type: "rest", rest: "full" },
    effects: [
      { target: "dc.all", value: 2 },
      { target: "heroDice.blocked", value: true }
    ],
    automation: "full"
  }),
  status("confused", {
    aliases: ["scrambled"],
    expiry: NONE,
    clearedBy: [{ method: "check", skill: "perception", timing: "endOfTurn" }],
    automation: "chatOnly"
  }),
  status("silenced", {
    aliases: ["muted"],
    expiry: END_OF_NEXT_TURN,
    automation: "chatOnly"
  }),
  status("charmed", {
    aliases: ["hypnotized"],
    expiry: NONE,
    clearedBy: [{ method: "damageFromSource" }],
    automation: "chatOnly"
  }),
  status("unconscious", {
    expiry: NONE,
    clearedBy: [{ method: "healing" }, { method: "combatEnd" }],
    effects: [
      { target: "actions.set", value: 0 },
      { target: "speed.set", value: 0 }
    ],
    automation: "full"
  }),
  // R-16: a character at 0 HP or below is dead. Not in the status table; system-defined.
  status("dead", {
    expiry: NONE,
    effects: [
      { target: "actions.set", value: 0 },
      { target: "speed.set", value: 0 }
    ],
    automation: "full"
  })
]);

/** Every status id, in display order. */
export const STATUS_IDS = Object.freeze(STATUSES.map((entry) => entry.id));

/** Status records by id. */
export const STATUSES_BY_ID = Object.freeze(
  Object.fromEntries(STATUSES.map((entry) => [entry.id, entry]))
);
