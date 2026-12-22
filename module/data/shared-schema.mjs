import { ABILITY_KEYS, SKILL_KEYS, RULES } from "../constants.mjs";
import { abilityLabelKey } from "../config.mjs";

//ACTOR

/**
 * Builds the shared attributes schema for Actors.
 * @param {object} fields - The foundry.data.fields reference.
 * @param {object} options
 * @param {boolean} options.isCharacter - Whether to include PC-specific fields like Hero Dice.
 */
export function buildAttributesSchema(fields, { isCharacter = false } = {}) {
  const { NumberField, SchemaField } = fields;

  const schema = {
    //NPC and Characters start with same intial hp. For npc it assumed that the gm will all most always
    //be changing the value, so it intial value is inconsequential.
    hp: new SchemaField({
      value: new NumberField({ required: true, integer: true, min: 0, initial: RULES.hpBaselineDefault }),
      max: new NumberField({ required: true, integer: true, min: 0, initial: RULES.hpBaselineDefault })
    }),
    dr: new NumberField({ required: true, integer: true, min: 0, initial: 0 }),
    actions: new NumberField({ required: true, integer: true, min: 0, initial: RULES.actionsPerTurn })
  };

  // Inject Character-only fields
  if (isCharacter) {
    schema.herodice = new SchemaField({
      value: new NumberField({
        required: true, integer: true, min: 0, max: RULES.heroDiceCapDefault, initial: RULES.heroDiceStartDefault
      }),
      max: new NumberField({
        required: true, integer: true, min: 0, max: RULES.heroDiceCapDefault, initial: RULES.heroDiceCapDefault
      })
    });
  } else {
    // NPCs start with an empty pool (R-08); the GM raises `max` for a special
    // or Boss NPC. `value` used to start at 5 against a max of 0 (bug B5).
    schema.herodice = new SchemaField({
      value: new NumberField({ required: true, integer: true, min: 0, max: RULES.heroDiceCapDefault, initial: 0 }),
      max: new NumberField({ required: true, integer: true, min: 0, max: RULES.heroDiceCapDefault, initial: 0 })
    });
    schema.movement= new NumberField({ required: true, integer: true, min: 0, initial: 3 })
  }

  return new SchemaField(schema);
}

/**
 * Build the abilities schema: one `{ dc }` per ability key.
 * @param {object} fields  foundry.data.fields
 */
export function buildAbilitiesSchema(fields) {
  const { NumberField, SchemaField } = fields;
  const dcField = (label) => new SchemaField({
    dc: new NumberField({
      required: true, integer: true,
      min: RULES.abilityRolledFloor, max: RULES.dcMax, initial: RULES.skillStartDC, label
    })
  });
  return new SchemaField(
    Object.fromEntries(ABILITY_KEYS.map((key) => [key, dcField(abilityLabelKey(key))]))
  );
}

/**
 * Build the skills schema: one `{ dc }` per skill key, all starting at the
 * skill start DC (file 02, step 3).
 * @param {object} fields  foundry.data.fields
 */
export function buildSkillsSchema(fields) {
  const { NumberField, SchemaField } = fields;
  const skill = () => new SchemaField({
    dc: new NumberField({
      required: true, integer: true,
      min: RULES.skillBuyFloor, max: RULES.dcMax, initial: RULES.skillStartDC
    })
  });
  return new SchemaField(Object.fromEntries(SKILL_KEYS.map((key) => [key, skill()])));
}


//ITEMS
//Origin items
const { NumberField, StringField, SchemaField, HTMLField, ArrayField, BooleanField } = foundry.data.fields;

// Helper: Ability Modifiers
const abilityModifierPart = () => new ArrayField(new SchemaField({
  ability: new StringField({ required: true, choices: [...ABILITY_KEYS] }),
  modifier: new NumberField({ required: true, integer: true, initial: -1 })
}));

// Helper: Skill Modifiers
const skillModifierPart = () => new ArrayField(new SchemaField({
  skill: new StringField({ required: true }),
  modifier: new NumberField({ required: true, integer: true, initial: -1 }),
  type: new StringField({ initial: "base" }) // "base", "related", etc.
}));

// Helper: Actions/Traits
// Cost are there for future implementaion of once per turn actions that
// cost more than one of the characters actions to perform when in iniative. 
const actionPart = () => new ArrayField(new SchemaField({
  name: new StringField({ initial: "" }),
  cost: new NumberField({ required: false, integer: true, min: 0, initial: 0 }),
  description: new StringField({ initial: "" })
}),
  { initial: [] }
);


// Helper: Hero Dice Actions
const heroDicePart = () => new ArrayField(new SchemaField({
  name: new StringField({ initial: "" }),
  cost: new NumberField({ required: true, integer: true, min: 1, initial: 1 }),
  description: new StringField({ initial: "" })
}));

/**
 * The Standardized Origin Factory
 * @param {object} options - Toggles for feature sets
 */
/**
 * Builds the schema for Origin-related data (Races, Classes, Backgrounds).
 * * We have removed the 'options' toggles to implement an "Always-On" schema.
 * * WHY:
 * 1. Schema Stability: In Foundry V12, defineSchema is static. It runs once when 
 * the class is initialized. It cannot reactively add/remove fields during play.
 * 2. Data Persistence: By always defining these fields, we ensure that if a user 
 * toggles 'hasSkills' off and then back on, their previous data is still there.
 * 3. Validation: UI toggles should control visibility (the "if" in your Handlebars), 
 * while the Schema controls the integrity of the data being saved.
 */
export function buildOriginSchema() {
  return {
    // These fields are now always present in the DataModel structure.
    // Use system.config.hasSkills (etc.) in your .hbs templates to 
    // decide whether to show the HTML for these fields.

    abilityModifiers: abilityModifierPart(),
    skillModifiers: skillModifierPart(),
    // Once-per-round abilities (R-09). Stored as `oncePerturn` before schema version 1 (S1-06).
    oncePerRound: actionPart(),
    heroDiceAbilities: heroDicePart()
  };
}