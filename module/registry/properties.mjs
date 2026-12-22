/**
 * Item property registry: the stable keys, groups and tier floors of every weapon and armor
 * property (schema contract v1, docs/SCHEMA.md §7). Plain frozen data, no Foundry globals.
 * Keys, labels and numbers are public data (D-23); it holds no effect text, which lives in the private content source (D-22). Automation
 * hooks and per-property numbers are added with the property automation epic (E42).
 */

/**
 * Property groups, in display order. `isFree` groups do not count against an item's property
 * budget (requirement properties gate access rather than add capability).
 */
export const PROPERTY_GROUPS = Object.freeze([
  Object.freeze({ key: "attribute", isFree: false }),
  Object.freeze({ key: "utility", isFree: false }),
  Object.freeze({ key: "combat", isFree: false }),
  Object.freeze({ key: "requirement", isFree: true }),
  Object.freeze({ key: "oncePerRound", isFree: false }),
  Object.freeze({ key: "heroDice", isFree: false })
]);

/** Rarity names by minimum tier (a rarity is a floor, not a fixed tier). */
export const RARITY_BY_MIN_TIER = Object.freeze({
  1: "common",
  2: "uncommon",
  3: "rare",
  4: "exotic",
  5: "legendary"
});

/** Weapon categories a weapon property can apply to. `missile` arrives with E20 (R-11). */
const ALL_WEAPONS = Object.freeze(["melee", "missile", "gun"]);

/** How a property is used: always on, once per round (R-09), or by spending Hero Dice. */
const ACTIVATION_BY_GROUP = Object.freeze({
  attribute: "passive",
  utility: "passive",
  combat: "passive",
  requirement: "passive",
  oncePerRound: "oncePerRound",
  heroDice: "heroDice"
});

/**
 * Build one frozen property record.
 * @param {"weapon"|"armor"} itemType
 * @param {string} group          A PROPERTY_GROUPS key.
 * @param {string} key            Stable camelCase key, stored in item data.
 * @param {number} minTier        Lowest item tier the property may appear on (1–5).
 * @param {object} [options]
 * @param {string[]} [options.applies]  Weapon categories it fits (weapons only).
 * @param {{min: number, isVariable: boolean}} [options.heroDiceCost]  Hero Dice group only.
 * @returns {Readonly<object>}
 */
function property(itemType, group, key, minTier, { applies = [], heroDiceCost = null } = {}) {
  return Object.freeze({
    key,
    itemType,
    group,
    minTier,
    rarity: RARITY_BY_MIN_TIER[minTier],
    applies: Object.freeze([...applies]),
    isFree: PROPERTY_GROUPS.find((entry) => entry.key === group).isFree,
    activation: ACTIVATION_BY_GROUP[group],
    heroDiceCost: heroDiceCost ? Object.freeze({ ...heroDiceCost }) : null,
    label: `STORYFORM.Property.${key.charAt(0).toUpperCase()}${key.slice(1)}`
  });
}

/** "Spend 1 Hero Die" vs "spend 1 or more Hero Dice". */
const COST_ONE = { min: 1, isVariable: false };
const COST_ONE_OR_MORE = { min: 1, isVariable: true };

const weapon = (group, key, minTier, options) => property("weapon", group, key, minTier, options);
const armor = (group, key, minTier, options) => property("armor", group, key, minTier, options);

/** Weapon properties (31), GM's Guide v0.1.2 file 13. */
export const WEAPON_PROPERTIES = Object.freeze([
  weapon("attribute", "light", 1, { applies: ["melee", "missile"] }),
  weapon("attribute", "twoHanded", 1, { applies: ALL_WEAPONS }),
  weapon("attribute", "heavy", 1, { applies: ALL_WEAPONS }),
  weapon("attribute", "reach", 1, { applies: ["melee"] }),
  weapon("attribute", "compact", 1, { applies: ["gun"] }),
  weapon("attribute", "powered", 1, { applies: ["gun"] }),
  weapon("attribute", "fragile", 1, { applies: ALL_WEAPONS }),
  weapon("attribute", "reinforced", 1, { applies: ALL_WEAPONS }),
  weapon("utility", "silent", 1, { applies: ALL_WEAPONS }),
  weapon("utility", "loud", 1, { applies: ["gun"] }),
  weapon("utility", "multipurpose", 1, { applies: ALL_WEAPONS }),
  weapon("utility", "illuminating", 1, { applies: ALL_WEAPONS }),
  weapon("utility", "signal", 1, { applies: ["gun", "missile"] }),
  weapon("combat", "piercing", 2, { applies: ALL_WEAPONS }),
  weapon("combat", "burst", 2, { applies: ["gun", "missile"] }),
  weapon("combat", "brace", 2, { applies: ["melee"] }),
  weapon("combat", "hook", 1, { applies: ["melee"] }),
  weapon("combat", "unstable", 1, { applies: ["gun"] }),
  weapon("combat", "vicious", 2, { applies: ALL_WEAPONS }),
  weapon("requirement", "cybernetic", 3, { applies: ALL_WEAPONS }),
  weapon("requirement", "arcaneBound", 3, { applies: ALL_WEAPONS }),
  weapon("requirement", "servoAssisted", 3, { applies: ALL_WEAPONS }),
  // The rules say "Melee/Heavy Gun"; which guns count as heavy is the GM's call, so the
  // validator only checks the category. Missile is included: canon missile weapons carry it
  // (rules review, S1-10).
  weapon("requirement", "strengthGated", 2, { applies: ALL_WEAPONS }),
  weapon("oncePerRound", "knockback", 3, { applies: ALL_WEAPONS }),
  weapon("oncePerRound", "switchFireMode", 2, { applies: ["gun"] }),
  weapon("oncePerRound", "disarm", 3, { applies: ["melee"] }),
  weapon("oncePerRound", "suppress", 3, { applies: ["gun"] }),
  weapon("heroDice", "breachingStrike", 3, { applies: ["melee"], heroDiceCost: COST_ONE_OR_MORE }),
  weapon("heroDice", "overcharge", 3, { applies: ["gun"], heroDiceCost: COST_ONE_OR_MORE }),
  weapon("heroDice", "bloodlettingEdge", 4, {
    applies: ["melee", "missile"],
    heroDiceCost: COST_ONE
  }),
  weapon("heroDice", "trueShot", 3, { applies: ALL_WEAPONS, heroDiceCost: COST_ONE })
]);

/** Armor properties (28), GM's Guide v0.1.2 file 14. */
export const ARMOR_PROPERTIES = Object.freeze([
  armor("attribute", "cumbersome", 1),
  armor("attribute", "lightweight", 1),
  armor("attribute", "concealable", 1),
  armor("attribute", "bulky", 1),
  armor("attribute", "fragile", 1),
  armor("attribute", "reinforced", 1),
  armor("utility", "sealedSystem", 1),
  armor("utility", "insulated", 1),
  armor("utility", "camouflage", 1),
  armor("utility", "utilityWebbing", 1),
  armor("utility", "buoyant", 1),
  armor("combat", "sturdy", 1),
  armor("combat", "spiked", 1),
  armor("combat", "padded", 1),
  armor("combat", "deflective", 2),
  armor("combat", "reactive", 2),
  armor("requirement", "strengthGated", 2),
  armor("requirement", "servoAssisted", 3),
  armor("requirement", "cybernetic", 3),
  armor("requirement", "arcaneBound", 3),
  armor("oncePerRound", "guardStance", 2),
  armor("oncePerRound", "braceForImpact", 2),
  armor("oncePerRound", "visorDown", 2),
  armor("oncePerRound", "quickSeal", 3),
  armor("heroDice", "emergencyBarrier", 3, { heroDiceCost: COST_ONE_OR_MORE }),
  armor("heroDice", "lastStand", 3, { heroDiceCost: COST_ONE }),
  armor("heroDice", "adaptivePlating", 4, { heroDiceCost: COST_ONE }),
  armor("heroDice", "overchargeShielding", 4, { heroDiceCost: COST_ONE_OR_MORE })
]);

/** Property group keys, in display order. */
export const PROPERTY_GROUP_KEYS = Object.freeze(PROPERTY_GROUPS.map((group) => group.key));

/** Rarity keys, lowest tier floor first. */
export const RARITY_KEYS = Object.freeze(Object.values(RARITY_BY_MIN_TIER));

/** Every property key, weapon and armor, without duplicates (shared keys share a label). */
export const PROPERTY_KEYS = Object.freeze([
  ...new Set([...WEAPON_PROPERTIES, ...ARMOR_PROPERTIES].map((entry) => entry.key))
]);

/** Property records by item type, then by key. */
export const PROPERTIES_BY_KEY = Object.freeze({
  weapon: Object.freeze(Object.fromEntries(WEAPON_PROPERTIES.map((entry) => [entry.key, entry]))),
  armor: Object.freeze(Object.fromEntries(ARMOR_PROPERTIES.map((entry) => [entry.key, entry])))
});

/**
 * Look up a property record.
 * @param {"weapon"|"armor"} itemType
 * @param {string} key
 * @returns {Readonly<object>|undefined} The record, or undefined for an unknown key.
 */
export function getPropertyDefinition(itemType, key) {
  return PROPERTIES_BY_KEY[itemType]?.[key];
}
