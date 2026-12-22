import { buildAttributesSchema , buildAbilitiesSchema, buildSkillsSchema } from "./shared-schema.mjs";
import { log } from "../utility/utility.mjs";
import { ABILITY_KEYS, SKILL_ABILITY } from "../constants.mjs";
import { abilityLabelKey } from "../config.mjs";
import {
  abilityDC,
  boughtSkillDC,
  effectiveSpeed,
  overspentAbilities,
  raceAbilityModifiers,
  rolledAbilityDC,
  skillDC,
  skillPointCost,
  skillPointPool
} from "../rules/index.mjs";
import { prepareModifierBase, prepareModifierTree } from "./modifier-data.mjs";

/**
 * An origin modifier as a whole number; a blank or missing value counts as 0.
 * @param {*} value
 * @returns {number}
 */
const toModifier = (value) => (Number.isInteger(value) ? value : 0);

export default class CharacterData extends foundry.abstract.TypeDataModel {

  static defineSchema() {
    const {
      NumberField,
      StringField,
      SchemaField,
      HTMLField
    } = foundry.data.fields;

    return {
      // ── CORE STATS ────────────────────────────────────────
      attributes: buildAttributesSchema(foundry.data.fields, { isCharacter: true }),
      // ── ABILITIES ──────────────────────────────────────────
      abilities: buildAbilitiesSchema(foundry.data.fields),
      // ── SKILLS ────────────────────────────────────────────
      skills: buildSkillsSchema(foundry.data.fields),
      // ── IDENTITY / BIOGRAPHY ──────────────────────────────
      details: new SchemaField({
        personality: new StringField({ initial: "" }),
        biography: new HTMLField({ initial: "" })
      })

    };
  }

  // ── Base Data ─────────────────────────────────────────────
  /** @override */
  prepareBaseData() {
    super.prepareBaseData();
    // Neutral modifier tree before Active Effects apply (S1-07).
    prepareModifierBase(this);
  }

  // ── Derived Data ──────────────────────────────────────────
  /** @override */
  prepareDerivedData() {
    log("preparing character derived data")
    super.prepareDerivedData();
    // Modifier pipeline (S1-07): `system.mod` from applied Active Effects. Situational DC changes
    // are applied per roll, not folded into the totals below (contract §3).
    const mod = prepareModifierTree(this);

    // For each ability, calculate how many skill points the player had to spend, based on the rule:
    // (20 - Ability DC) × 3 = Skill Points for that group
    log("getting abilities and skill points");
    const abilities = this.abilities;

    //Calculte characters damage resistance based on equiped armor
    // Find all items of type 'armor' that are marked as equipped
    log("calculating damage resistance")
    const equippedArmor = this.parent.items.filter(i =>
      i.type === "armor" && i.system.equipped === true
    );
    // If exactly one armor is equipped, use its DR. 
    // If 0 or >1, DR resets to 0.
    if (equippedArmor.length === 1) {
      this.attributes.dr = equippedArmor[0].system.dr ?? 0;
    } else {
      this.attributes.dr = 0;
      // Optional: If length > 1, we could log a warning to the console
    }
    //log("***********",race);
    const actor = this.parent;
    //Map embedded items to identify the active Origins
    const raceItem = actor.itemTypes.race?.[0];
    const classItem = actor.itemTypes.class?.[0];
    const backgroundItem = actor.itemTypes.background?.[0];

    //Sync Item Names to the Schema Fields (system.details)
    this.details.race = raceItem?.name ?? "";
    this.details.class = classItem?.name ?? "";
    this.details.background = backgroundItem?.name ?? "";

    //Aggregate Modifiers
    const mods = {
      abilities: Object.fromEntries(ABILITY_KEYS.map((key) => [key, 0])),
      skills: {}
    };
    for (const key of ABILITY_KEYS) this.abilities[key].skillPointsSpent = 0;

    // Race Modifiers
    if (raceItem) {
      log("this.attributes.hp.tempMax", this.attributes.hp.tempMax);
      this.attributes.movement = raceItem.system.movement ?? this.attributes.movement;
      mods.abilities = raceAbilityModifiers(raceItem.system.abilityModifiers);
      raceItem.system.skillModifiers?.forEach(m => mods.skills[m.skill] = (mods.skills[m.skill] || 0) + toModifier(m.modifier));
    }
    // Speed after status modifiers; halvings stack (R-45).
    this.attributes.movement = effectiveSpeed(this.attributes.movement, mod);
    this.attributes.hp.tempMax = this.attributes.hp.max + (raceItem?.system.hpBonus ?? 0);
    // Class/Background Modifiers    
    [classItem, backgroundItem].forEach(item => {
      if (!item) return;
      item.system.skillModifiers?.forEach(m => mods.skills[m.skill] = (mods.skills[m.skill] || 0) + toModifier(m.modifier));

    });

    // Abilities: rolled floor 8, then race modifiers, which may go lower; below the soft
    // floor of 6 is flagged for a warning, not blocked (R-05).
    for (let [id, ability] of Object.entries(this.abilities)) {
      const base = rolledAbilityDC(ability.dc);
      const { dc, isBelowSoftFloor } = abilityDC(ability.dc, [mods.abilities[id] || 0]);
      ability.total = dc;
      ability.isBelowSoftFloor = isBelowSoftFloor;
      // R-04: skill points come from the ability DC after race modifiers.
      ability.skillPoints = skillPointPool(dc);
      ability.dc = base;
    }

    // Skills: points can't buy below 8; origin modifiers stack down to 5 (R-06).
    for (let [id, skill] of Object.entries(this.skills)) {
      const base = boughtSkillDC(skill.dc);

      skill.total = skillDC(skill.dc, [mods.skills[id] || 0]);
      const cost = skillPointCost(skill.dc);

      const mapping = SKILL_ABILITY[id] ?? null;

      if (this.abilities[mapping]) {
        this.abilities[mapping].skillPointsSpent += cost;
      }

      skill.dc = base
    }

    // Shown on the sheet; overspending only warns (PO decision P4).
    for (const ability of Object.values(this.abilities)) {
      ability.skillPointsRemaining = ability.skillPoints - ability.skillPointsSpent;
      ability.isOverspent = ability.skillPointsRemaining < 0;
    }

    log("derived data finished");
  }

  async _preUpdate(changed, options, user) {
    const result = await super._preUpdate(changed, options, user);
    if (result === false) return false;

    // Only validate if skills or abilities are being updated
    if (!changed.system?.skills && !changed.system?.abilities) return true;

    // Merge the changes with current data to see the "future" state
    const abilities = foundry.utils.mergeObject(this.abilities, changed.system?.abilities || {}, { inplace: false });
    const skills = foundry.utils.mergeObject(this.skills, changed.system?.skills || {}, { inplace: false });

    // R-04: the limit counts race modifiers, and the warning says so (QA D15).
    const raceItem = this.parent?.itemTypes?.race?.[0];
    const raceModifiers = raceAbilityModifiers(raceItem?.system.abilityModifiers);
    const abilityDCs = Object.fromEntries(ABILITY_KEYS.map((key) => [key, abilities[key].dc]));
    const skillDCs = Object.fromEntries(Object.entries(skills).map(([key, skill]) => [key, skill.dc]));
    for (const entry of overspentAbilities(abilityDCs, skillDCs, raceModifiers)) {
      const ability = game.i18n.localize(abilityLabelKey(entry.ability));
      const data = { ability, spent: entry.spent, limit: entry.pool, dc: entry.dc, race: raceItem?.name };
      const key = entry.raceModifier !== 0
        ? "STORYFORM.Warning.SkillPointsExceededRace"
        : "STORYFORM.Warning.SkillPointsExceeded";
      ui.notifications.warn(game.i18n.format(key, data));
    }
    return true;
  }


}
