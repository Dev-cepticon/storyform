/**
 * Storyform constants: stable keys and rule numbers.
 *
 * Plain, frozen data with no Foundry globals, so it can be imported by data
 * models at schema-definition time, by the pure rules module (E05) and by
 * `node --test`. Keys are the values stored in documents: never rename one
 * without a migration (BEST_PRACTICES §6). Display labels live in
 * `module/config.mjs` as i18n keys.
 *
 * Spec: planning E04 key list (S1-04). Rule citations (R-xx) point to the
 * owner's rulings log; "file NN" points to the GM's Guide rules file.
 */

/** The system id, as in system.json. Used for settings and flags. */
export const SYSTEM_ID = "storyform";

/** Ability keys, in display order. */
export const ABILITY_KEYS = Object.freeze(["str", "dex", "int", "cha"]);

/** Skill keys grouped by governing ability; order within a group is display order. */
export const SKILLS_BY_ABILITY = Object.freeze({
  str: Object.freeze(["brawling", "climb", "intimidate", "athletics"]),
  dex: Object.freeze(["melee", "shooting", "piloting", "stealth"]),
  int: Object.freeze(["firstAid", "repair", "techArcana", "perception"]),
  cha: Object.freeze(["charm", "deception", "gatherInfo", "haggle"])
});

/** Every skill key, flattened from SKILLS_BY_ABILITY (same order). */
export const SKILL_KEYS = Object.freeze(ABILITY_KEYS.flatMap((ability) => SKILLS_BY_ABILITY[ability]));

/** Skill key → governing ability key. */
export const SKILL_ABILITY = Object.freeze(
  Object.fromEntries(
    ABILITY_KEYS.flatMap((ability) => SKILLS_BY_ABILITY[ability].map((skill) => [skill, ability]))
  )
);

/** Creature size keys, smallest first. */
export const SIZE_KEYS = Object.freeze(["tiny", "small", "medium", "large", "huge"]);

/** NPC stance keys (stored in `system.stance`; the rename to disposition waits for E20). */
export const STANCE_KEYS = Object.freeze(["friendly", "neutral", "hostile"]);

/** Weapon category keys. `missile` arrives with weapon schema v2 (E20, R-11). */
export const WEAPON_CATEGORY_KEYS = Object.freeze(["melee", "gun"]);

/** Skill modifier types. `base` is the "primary" skill; the rename was not approved. */
export const SKILL_MOD_TYPES = Object.freeze(["base", "related"]);

/** Document sub-types, as in system.json. */
export const ACTOR_TYPES = Object.freeze(["character", "npc"]);
export const ITEM_TYPES = Object.freeze(["weapon", "armor", "class", "race", "background", "derp"]);

/** Item types a character may own only one of. */
export const ORIGIN_TYPES = Object.freeze(["race", "class", "background"]);

/**
 * Rule numbers. Mirrored as `CONFIG.STORYFORM.rules`. Values marked
 * provisional may change with a ruling; consumers must read them from here.
 */
export const RULES = Object.freeze({
  /** Every skill starts at this DC (file 02, step 3). */
  skillStartDC: 20,
  /** Skill points per ability: (skillPointBase − ability DC) × skillPointMultiplier (file 02, step 3). */
  skillPointBase: 20,
  skillPointMultiplier: 3,
  /** Lowest ability DC a player can roll or enter (R-05). */
  abilityRolledFloor: 8,
  /** Ability DCs below this after race modifiers get a warning (R-05). */
  abilitySoftFloor: 6,
  /** Lowest skill DC that skill points can buy (R-06). */
  skillBuyFloor: 8,
  /** Lowest skill DC after class and background modifiers (R-06). */
  skillAbsoluteFloor: 5,
  /** Highest DC the schema accepts. */
  dcMax: 30,
  /** Each attack after the first in a turn adds this to the DC (file 04: +2, +4). */
  attackPenaltyStep: 2,
  /** Attack index whose penalty is the largest (third attack, +4; file 04). Later ones are clamped. */
  maxAttackIndex: 2,
  /**
   * Largest total Difficulty added to a DC, either direction (R-12: +5; file 03 also bounds the
   * total at −5). The multi-attack penalty sits on top of this cap (R-44).
   */
  difficultyCap: 5,
  /** Optional Skill Based Criticals: a margin larger than this is a critical (file 10, R-13). */
  skillCritMargin: 5,
  /** A critical hit doubles the rolled damage total before DR (R-20). */
  critDamageMultiplier: 2,
  /** Actions per turn (file 04, R-13). */
  actionsPerTurn: 3,
  /** Hero Die size (file 03). */
  heroDie: "d6",
  /** Hero Dice a new character starts with, and the default cap (R-08). */
  heroDiceStartDefault: 5,
  heroDiceCapDefault: 5,
  /** Highest cap a world setting may choose (design limit; the schema widens in E07/E25). */
  heroDiceCapLimit: 10,
  /** Starting and maximum HP for characters (file 03, R-13). */
  hpBaselineDefault: 15,
  /** HP at or below this (and above 0) means unconscious (R-16). */
  unconsciousMaxHP: 3,
  /** Natural d20 results that count as critical success / failure (R-02). */
  critDie: 20,
  fumbleDie: 1,
  /** How a check total is compared with its DC: "gt" (core) or "gte" (optional) (R-01). */
  successComparator: "gt",
  /** Most status effects on one target at once (R-22). */
  maxStatusEffects: 2,
  /** Provisional (R-23): DR ignored by Piercing; requirement penalties; Strength-gated DCs by tier. */
  piercingDR: 2,
  requirementPenalty: 5,
  strengthGatedPenalty: 2,
  strengthGatedDC: Object.freeze({ 2: 11, 3: 11, 4: 9, 5: 9 }),
  /** Optional standard array for abilities (R-33). */
  standardArray: Object.freeze([9, 11, 13, 15])
});
