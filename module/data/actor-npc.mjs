import { buildAttributesSchema, buildAbilitiesSchema, buildSkillsSchema} from "./shared-schema.mjs";
import { log } from "../utility/utility.mjs";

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
   * Derive the check totals that rolls read.
   *
   * `rollSkill` and `rollAbilityCheck` compare against `skill.total` and
   * `ability.total` (module/rolls/skill-roll.mjs). NPCs never had these, so
   * every NPC roll compared against NaN and failed (bug B4). NPCs carry no
   * origin items, so for now the total is simply the stored DC.
   * TODO(E08): replace with the shared modifier pipeline (status effects,
   * Active Effects) used by characters.
   * @override
   */
  prepareDerivedData() {
    super.prepareDerivedData();
    for (const ability of Object.values(this.abilities)) ability.total = ability.dc;
    for (const skill of Object.values(this.skills)) skill.total = skill.dc;
  }
}
