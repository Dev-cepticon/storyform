/**
 * CONFIG.STORYFORM: lookup tables for sheets, rolls and macros.
 *
 * Built once at `init` from the plain keys in `constants.mjs`. Labels are
 * i18n KEYS, not localized text, so modules can extend these lists at `init`
 * and the text follows the user's language. Localize at render time:
 * `{{localize entry.label}}` in templates, `game.i18n.localize(entry.label)`
 * in code. Array order is display order.
 */
import {
  ABILITY_KEYS,
  SKILLS_BY_ABILITY,
  SKILL_KEYS,
  SKILL_ABILITY,
  SIZE_KEYS,
  STANCE_KEYS,
  WEAPON_CATEGORY_KEYS,
  RULES
} from "./constants.mjs";

/** "firstAid" → "FirstAid", for building the existing flat i18n keys. */
const pascal = (key) => key.charAt(0).toUpperCase() + key.slice(1);

/** i18n key for an ability label (existing flat key, e.g. STORYFORM.AbilityStr). */
export const abilityLabelKey = (key) => `STORYFORM.Ability${pascal(key)}`;

/** i18n key for a skill label (existing flat key, e.g. STORYFORM.SkillFirstAid). */
export const skillLabelKey = (key) => `STORYFORM.Skill${pascal(key)}`;

/**
 * Build CONFIG.STORYFORM. Call at `init`, before data models are registered.
 */
export function registerSystemConfig() {
  const skillEntry = (key) => ({ key, label: skillLabelKey(key), ability: SKILL_ABILITY[key] });

  CONFIG.STORYFORM = {
    abilities: ABILITY_KEYS.map((key) => ({ key, label: abilityLabelKey(key) })),
    skills: SKILL_KEYS.map(skillEntry),
    skillsByAbility: Object.fromEntries(
      ABILITY_KEYS.map((ability) => [ability, SKILLS_BY_ABILITY[ability].map(skillEntry)])
    ),
    skillAbilityMap: SKILL_ABILITY,
    sizes: SIZE_KEYS.map((key) => ({ key, label: `STORYFORM.Size${pascal(key)}` })),
    stances: STANCE_KEYS.map((key) => ({ key, label: `STORYFORM.Stance${pascal(key)}` })),
    weaponCategories: WEAPON_CATEGORY_KEYS.map((key) => ({
      key,
      label: `STORYFORM.Weapon.Category.${pascal(key)}`
    })),
    rules: RULES
  };
}

/**
 * Turn a CONFIG list into a `{ key: label }` object for `{{selectOptions}}`.
 * Labels stay i18n keys; pass `localize=true` to the helper.
 * @param {{key: string, label: string}[]} entries
 * @returns {Record<string, string>}
 */
export function toSelectOptions(entries) {
  return Object.fromEntries(entries.map(({ key, label }) => [key, label]));
}

/**
 * Copy a CONFIG list with labels localized, for templates that print
 * `entry.label` directly.
 * @param {{key: string, label: string}[]} entries
 * @returns {{key: string, label: string}[]}
 */
export function localizeEntries(entries) {
  return entries.map((entry) => ({ ...entry, label: game.i18n.localize(entry.label) }));
}
