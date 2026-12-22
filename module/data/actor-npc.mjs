import { buildAttributesSchema, buildAbilitiesSchema, buildSkillsSchema} from "./shared-schema.mjs";
import { prepareModifierBase, prepareModifierTree } from "./modifier-data.mjs";

export default class NpcData extends foundry.abstract.TypeDataModel {

  static defineSchema() {
    const {
      NumberField,
      StringField,
      SchemaField,
      HTMLField,
      ArrayField
    } = foundry.data.fields;

    return {
      attributes: buildAttributesSchema(foundry.data.fields, { isCharacter: false }),
      abilities: buildAbilitiesSchema(foundry.data.fields),
      skills: buildSkillsSchema(foundry.data.fields),
      details: new SchemaField({
        biography: new HTMLField({ initial: "" }),
        size: new StringField({ required: false, initial: "medium" }),
        challenge: new NumberField({ required: false, initial: 1 })
      }),
      stance: new StringField({ required: false, initial: "neutral" }),
      combat: new SchemaField({
        attacks: new ArrayField(new SchemaField({
          name: new StringField({ initial: "" }),
          damage: new StringField({ initial: "" }),
          skill: new StringField({ initial: "" })
        }))
      }),
      //TODO: For use later in NPC sheet
      meta: new SchemaField({
        faction: new StringField({ required: false, initial: "" }),
        tags: new ArrayField(new StringField())
      })
    };
  }
  /**
   * Neutral modifier tree before Active Effects apply (S1-07).
   * @override
   */
  prepareBaseData() {
    super.prepareBaseData();
    prepareModifierBase(this);
  }

  /**
   * Derive the check totals that rolls read, and the modifier tree.
   *
   * `rollSkill` and `rollAbilityCheck` compare against `skill.total` and
   * `ability.total` (module/rolls/skill-roll.mjs). NPCs never had these, so
   * every NPC roll compared against NaN and failed (bug B4). NPCs carry no
   * origin items, so for now the total is simply the stored DC. Situational DC
   * changes from `system.mod` are applied per roll (contract §3). Speed is a
   * stored, editable NPC field, so status Speed changes are not written over it;
   * E20 adds a stored base and a derived Speed.
   * @override
   */
  prepareDerivedData() {
    super.prepareDerivedData();
    prepareModifierTree(this);
    for (const ability of Object.values(this.abilities)) ability.total = ability.dc;
    for (const skill of Object.values(this.skills)) skill.total = skill.dc;
  }
}
