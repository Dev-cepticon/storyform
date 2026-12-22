import { WEAPON_CATEGORY_KEYS } from "../constants.mjs";

export default class WeaponData extends foundry.abstract.TypeDataModel {

  static defineSchema() {
    const {
      NumberField,
      StringField,
      SchemaField,
      HTMLField,
      ArrayField
    } = foundry.data.fields;

    return {

      // Tier 1-4 for melee, 1-5 for guns.
      // Single model for both — category drives behaviour.
      tier: new NumberField({
        required: true, integer: true,
        min: 1, max: 5, initial: 1,
        label: "STORYFORM.WeaponTier"
      }),

      // "melee" or "gun"
      category: new StringField({
        required: true,
        initial: "melee",
        choices: [...WEAPON_CATEGORY_KEYS],
        label: "STORYFORM.WeaponCategory"
      }),

      // Damage formula e.g. "1d6", "3d6"
      // Stored as string so it can be rolled directly.
      damage: new StringField({
        required: true,
        initial: "1d4",
        label: "STORYFORM.WeaponDamage"
      }),

      // Properties are free-text — the rules treat them
      // as open-ended examples, not a fixed list.
      properties: new ArrayField(
        new SchemaField({
          name: new StringField({initial: ""}),
          description: new StringField({initial: ""})
        }),
        {label: "STORYFORM.WeaponProperties"}
      ),
      description: new HTMLField({ initial: "" })
    };
  }

  // ── Derived Data ──────────────────────────────────────────

  /**
   * Derive the tier default damage formula.
   *
   * Shown as a hint on the sheet and used by attacks when the Damage field is
   * blank; a manually entered formula always wins. Each default sits at the
   * tier's maximum damage ceiling from the GM's Guide, "Item Creation Rules"
   * (rules file 07): melee/missile ceiling 2 + 2N, gun ceiling 6 + 2N
   * (sprint decision D8). Non-gun weapons use the melee/missile table until
   * the weapon schema v2 adds a missile category (E20).
   * @override
   */
  prepareDerivedData() {
    super.prepareDerivedData();
    const table = this.category === "gun"
      ? WeaponData.GUN_TIER_DEFAULT_DAMAGE
      : WeaponData.MELEE_TIER_DEFAULT_DAMAGE;

    this.defaultDamage = table[this.tier] ?? WeaponData.MELEE_TIER_DEFAULT_DAMAGE[1];
  }

  /** Tier → default formula for melee/missile weapons (ceiling 4/6/8/10/12). */
  static MELEE_TIER_DEFAULT_DAMAGE = Object.freeze({
    1: "1d4", 2: "1d6", 3: "1d8", 4: "1d10", 5: "1d12"
  });

  /** Tier → default formula for guns (ceiling 8/10/12/14/16). */
  static GUN_TIER_DEFAULT_DAMAGE = Object.freeze({
    1: "1d8", 2: "1d10", 3: "1d12", 4: "1d12+1d2", 5: "2d8"
  });
}
