import { buildOriginSchema } from "./shared-schema.mjs";
import { migrateOriginSystemSource } from "../migrations/once-per-round.mjs";
import { SIZE_KEYS } from "../constants.mjs";
//import { log } from "../utility/utility.mjs";


export default class RaceData extends foundry.abstract.TypeDataModel {

  /**
   * Read-time migration: move 0.2.x `oncePerturn` entries to `oncePerRound` (S1-06), so documents
   * the world migration can't reach (locked compendia, imports) still load correctly.
   * @override
   */
  static migrateData(source) {
    migrateOriginSystemSource(source);
    return super.migrateData(source);
  }

  /** @override */
  static defineSchema() {
    const {
      NumberField,
      StringField,
      SchemaField,
      HTMLField,
      ArrayField,
      BooleanField
    } = foundry.data.fields;

    return {
      config: new SchemaField({
        hasAbilities: new BooleanField({ initial: true }),
        hasSkills: new BooleanField({ initial: false }),
        hasAction: new BooleanField({initial: false}),
        hasHeroDice: new BooleanField({initial: false}),
        editMode: new BooleanField({initial: false}),
        showSidebar: new BooleanField({initial: false})
      }),

      // name: new StringField({
      //   required: true,
        
      // }),
      hpBonus: new NumberField({
        required: true, integer: true, initial: 0,
        label: "STORYFORM.RaceHpBonus"
      }),
      size: new StringField({
        initial: "medium",
        choices: [...SIZE_KEYS],
        label: "STORYFORM.RaceSize"
      }),
      age: new SchemaField({
        maturity: new NumberField({ integer: true, initial: 18 }),
        max: new NumberField({ integer: true, initial: 100 })
      }),
      // Movement speed in squares
      movement: new NumberField({
        required: true, integer: true,
        min: 1, initial: 3,
        label: "STORYFORM.AttributeMovement"
      }),
      //Optional racial trait — toggle to show/hide fields
      racialTrait: new SchemaField({
        hasTrait: new BooleanField({ initial: false }),
        name: new StringField({ initial: "" }),
        description: new StringField({ initial: "" })
      }),
      description: new HTMLField({
        required: true,
        initial: "",
        label: "STORYFORM.Description"
      }),
      //build out all mods and actions so that GMs can toggle custom origins that defy the rules.
      ...buildOriginSchema(),

    };
  }
}
