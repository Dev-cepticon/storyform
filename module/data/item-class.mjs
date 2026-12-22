import { buildOriginSchema } from "./shared-schema.mjs";
import { migrateOriginSystemSource } from "../migrations/once-per-round.mjs";
//import { log } from "../utility/utility.mjs";

export default class ClassData extends foundry.abstract.TypeDataModel {

  /**
   * Read-time migration: move 0.2.x `oncePerturn` entries to `oncePerRound` (S1-06), so documents
   * the world migration can't reach (locked compendia, imports) still load correctly.
   * @override
   */
  static migrateData(source) {
    migrateOriginSystemSource(source);
    return super.migrateData(source);
  }

  static defineSchema() {
    const {
      NumberField,
      StringField,
      SchemaField,
      HTMLField,
      ArrayField
    } = foundry.data.fields;

    return {

      // Class role description shown on the sheet
      role: new StringField({ initial: "" }),
      description: new HTMLField({ initial: "" }),
      ...buildOriginSchema(),
    };
  }
}
