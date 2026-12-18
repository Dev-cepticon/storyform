/**
 * Storyform QA fixture script (Sprint 0, S0-03).
 *
 * WHAT IT DOES
 *   Creates a known, repeatable set of test documents for the 0.2.6 regression
 *   checklist (tests/REGRESSION.md, steps H1–H9). Every document lives in a
 *   folder named "SF-QA Fixtures" (one Item folder, one Actor folder).
 *
 *   Items  (Item folder "SF-QA Fixtures")
 *     - "SF-QA Class"                 class, 2 once-per-turn entries, 3 skill modifiers, 2 Hero Dice abilities
 *     - "SF-QA Background"            background, 1 once-per-turn entry, 2 skill modifiers
 *     - "Elf"                         race, Dex -2 / Int -1, movement 4, 1 trait, 1 once-per-turn entry
 *     - "Dwarf"                       race, Str -2 / Int -1, movement 2, HP bonus +1
 *     - "SF-QA Weapon"                weapon, melee Tier 2, damage 1d6, 2 properties
 *     - "SF-QA Weapon (Blank Damage)" weapon, melee Tier 2, damage "" (S0-12 / H9)
 *     - "SF-QA Gun T5 (Blank Damage)" weapon, gun Tier 5, damage "" (S0-12 default-table check)
 *     - "SF-QA Armor"                 armor, Tier 2, DR 2, 1 property
 *     - "SF-QA Derp"                  derp with a situational bonus
 *   Actors (Actor folder "SF-QA Fixtures")
 *     - "SF-QA Character"             character owning Elf, SF-QA Class, SF-QA Background, both melee
 *                                     weapons, SF-QA Armor (equipped) and SF-QA Derp; biography with a link
 *     - "SF-QA NPC"                   npc, Stealth DC 12, Str DC 14, 1 attack, biography with a link.
 *                                     Hero Dice are left at the schema default on purpose (H5 / S0-08).
 *
 * USAGE (GM only, Foundry v13, Storyform system)
 *   1. Paste the whole file into the browser console (F12), or into a new
 *      Script macro and run it.
 *   2. MODE "reset" (default): deletes every document currently inside the two
 *      "SF-QA Fixtures" folders, then recreates the set above. Running it again
 *      always gives the same clean starting state.
 *   3. MODE "cleanup": deletes every document inside the two folders and the
 *      folders themselves. Set MODE below before running.
 *
 * SAFETY
 *   Only documents inside the "SF-QA Fixtures" folders are deleted. Do not put
 *   your own documents in those folders. Nothing outside them is touched.
 *
 * CONTENT RULE (D-22)
 *   Names, numbers and one-line placeholder text only. No rules text. This file
 *   is in a public repo.
 *
 * Field names match the 0.2.5 data models in module/data/*.mjs exactly
 * (including the legacy `oncePerturn` key, which stays until the E07 migration).
 * Notifications are plain English on purpose: this is a test tool, not system UI.
 */
(async () => {
  /** @type {"reset" | "cleanup"} Change to "cleanup" to remove all fixtures. */
  const MODE = "reset";

  const FOLDER_NAME = "SF-QA Fixtures";
  const FLAG_SCOPE = "storyform";
  const FIXTURE_FLAG = { [FLAG_SCOPE]: { qaFixture: true } };

  if (game.system.id !== "storyform") {
    ui.notifications.error("SF-QA fixtures: the active system is not Storyform.");
    return;
  }
  if (!game.user.isGM) {
    ui.notifications.error("SF-QA fixtures: only a GM can run this script.");
    return;
  }

  /**
   * Finds the fixture folder for a document type, optionally creating it.
   * @param {"Item" | "Actor"} documentType
   * @param {boolean} createIfMissing
   * @returns {Promise<Folder | undefined>}
   */
  async function getFixtureFolder(documentType, createIfMissing) {
    const existingFolder = game.folders.find(
      (folder) => folder.type === documentType && folder.name === FOLDER_NAME
    );
    if (existingFolder || !createIfMissing) return existingFolder;
    return Folder.create({ name: FOLDER_NAME, type: documentType, sorting: "a", flags: FIXTURE_FLAG });
  }

  /**
   * Deletes every document directly inside a fixture folder.
   * @param {Folder | undefined} folder
   * @returns {Promise<number>} How many documents were deleted.
   */
  async function deleteFolderContents(folder) {
    if (!folder) return 0;
    const documentIds = folder.contents.map((document) => document.id);
    if (documentIds.length === 0) return 0;
    await folder.documentClass.deleteDocuments(documentIds);
    return documentIds.length;
  }

  const existingItemFolder = await getFixtureFolder("Item", false);
  const existingActorFolder = await getFixtureFolder("Actor", false);
  const deletedCount =
    (await deleteFolderContents(existingActorFolder)) + (await deleteFolderContents(existingItemFolder));

  if (MODE === "cleanup") {
    for (const folder of [existingActorFolder, existingItemFolder]) {
      if (folder) await folder.delete();
    }
    ui.notifications.info(`SF-QA fixtures: removed ${deletedCount} documents and the fixture folders.`);
    return;
  }

  const itemFolder = await getFixtureFolder("Item", true);
  const actorFolder = await getFixtureFolder("Actor", true);

  // ── World items ──────────────────────────────────────────────
  const placeholderLine = "<p>SF-QA placeholder description.</p>";

  const itemSources = [
    {
      name: "SF-QA Class",
      type: "class",
      system: {
        role: "SF-QA placeholder role",
        description: placeholderLine,
        abilityModifiers: [],
        skillModifiers: [
          { skill: "melee", modifier: -2, type: "base" },
          { skill: "athletics", modifier: -1, type: "related" },
          { skill: "perception", modifier: -1, type: "related" }
        ],
        // Two entries so H3 (S0-06) can prove the list survives an unrelated edit.
        oncePerturn: [
          { name: "SF-QA Once A", cost: 0, description: "Placeholder once-per-turn effect A." },
          { name: "SF-QA Once B", cost: 0, description: "Placeholder once-per-turn effect B." }
        ],
        heroDiceAbilities: [
          { name: "SF-QA Hero A", cost: 1, description: "Placeholder Hero Dice effect A." },
          { name: "SF-QA Hero B", cost: 1, description: "Placeholder Hero Dice effect B." }
        ]
      }
    },
    {
      name: "SF-QA Background",
      type: "background",
      system: {
        roleplaying: "SF-QA placeholder roleplaying note.",
        description: placeholderLine,
        abilityModifiers: [],
        skillModifiers: [
          { skill: "stealth", modifier: -2, type: "base" },
          { skill: "charm", modifier: -1, type: "related" }
        ],
        oncePerturn: [
          { name: "SF-QA Background Once", cost: 0, description: "Placeholder once-per-turn effect." }
        ],
        heroDiceAbilities: []
      }
    },
    {
      name: "Elf",
      type: "race",
      system: {
        config: {
          hasAbilities: true,
          hasSkills: false,
          hasAction: true,
          hasHeroDice: false,
          editMode: false,
          showSidebar: false
        },
        hpBonus: 0,
        size: "medium",
        age: { maturity: 18, max: 100 },
        movement: 4,
        racialTrait: { hasTrait: true, name: "SF-QA Trait A", description: "Placeholder trait." },
        description: placeholderLine,
        abilityModifiers: [
          { ability: "dex", modifier: -2 },
          { ability: "int", modifier: -1 }
        ],
        skillModifiers: [],
        oncePerturn: [{ name: "SF-QA Race Once", cost: 0, description: "Placeholder once-per-turn effect." }],
        heroDiceAbilities: []
      }
    },
    {
      name: "Dwarf",
      type: "race",
      system: {
        config: {
          hasAbilities: true,
          hasSkills: false,
          hasAction: false,
          hasHeroDice: false,
          editMode: false,
          showSidebar: false
        },
        // Non-zero so the race swap in H6 visibly changes max HP and movement.
        hpBonus: 1,
        size: "medium",
        age: { maturity: 18, max: 100 },
        movement: 2,
        racialTrait: { hasTrait: true, name: "SF-QA Trait B", description: "Placeholder trait." },
        description: placeholderLine,
        abilityModifiers: [
          { ability: "str", modifier: -2 },
          { ability: "int", modifier: -1 }
        ],
        skillModifiers: [],
        oncePerturn: [],
        heroDiceAbilities: []
      }
    },
    {
      name: "SF-QA Weapon",
      type: "weapon",
      system: {
        tier: 2,
        category: "melee",
        damage: "1d6",
        properties: [
          { name: "SF-QA Prop A", description: "Placeholder property effect A." },
          { name: "SF-QA Prop B", description: "Placeholder property effect B." }
        ],
        description: placeholderLine
      }
    },
    {
      // H9 / S0-12: an empty damage formula must fall back to the tier default.
      name: "SF-QA Weapon (Blank Damage)",
      type: "weapon",
      system: { tier: 2, category: "melee", damage: "", properties: [], description: placeholderLine }
    },
    {
      // S0-12 corrected default table: a Tier 5 gun should show the Tier 5 gun default.
      name: "SF-QA Gun T5 (Blank Damage)",
      type: "weapon",
      system: { tier: 5, category: "gun", damage: "", properties: [], description: placeholderLine }
    },
    {
      name: "SF-QA Armor",
      type: "armor",
      system: {
        tier: 2,
        dr: 2,
        properties: [{ name: "SF-QA Armor Prop", description: "Placeholder armor property effect." }],
        description: placeholderLine,
        equipped: false
      }
    },
    {
      name: "SF-QA Derp",
      type: "derp",
      system: {
        earnsHeroDie: true,
        hasBonus: true,
        bonusValue: 2,
        bonusCondition: "SF-QA placeholder condition.",
        description: placeholderLine
      }
    }
  ];

  const createdItems = await Item.createDocuments(
    itemSources.map((source) => ({ ...source, folder: itemFolder.id, flags: FIXTURE_FLAG }))
  );
  const itemsByName = Object.fromEntries(createdItems.map((item) => [item.name, item]));
  const linkedWeapon = itemsByName["SF-QA Weapon"];
  const biographyWithLink =
    `<p>SF-QA placeholder biography. Link: @UUID[${linkedWeapon.uuid}]{SF-QA Weapon}</p>`;

  /**
   * Copies a world item as embedded item data for an actor.
   * @param {string} itemName
   * @param {object} [systemOverrides]
   * @returns {object}
   */
  function embeddedCopy(itemName, systemOverrides = {}) {
    const itemData = itemsByName[itemName].toObject();
    delete itemData._id;
    delete itemData.folder;
    foundry.utils.mergeObject(itemData.system, systemOverrides);
    return itemData;
  }

  // ── Actors ───────────────────────────────────────────────────
  // Character skill DCs stay inside each ability's skill-point pool,
  // (20 - ability DC) x 3, so the over-budget warning never fires.
  const characterSource = {
    name: "SF-QA Character",
    type: "character",
    folder: actorFolder.id,
    flags: FIXTURE_FLAG,
    system: {
      abilities: { str: { dc: 12 }, dex: { dc: 10 }, int: { dc: 14 }, cha: { dc: 16 } },
      skills: {
        brawling: { dc: 12 },
        athletics: { dc: 14 },
        melee: { dc: 8 },
        shooting: { dc: 10 },
        stealth: { dc: 12 },
        perception: { dc: 14 },
        charm: { dc: 16 }
      },
      details: { personality: "SF-QA placeholder personality.", biography: biographyWithLink }
    },
    items: [
      embeddedCopy("Elf"),
      embeddedCopy("SF-QA Class"),
      embeddedCopy("SF-QA Background"),
      embeddedCopy("SF-QA Weapon"),
      embeddedCopy("SF-QA Weapon (Blank Damage)"),
      embeddedCopy("SF-QA Armor", { equipped: true }),
      embeddedCopy("SF-QA Derp")
    ]
  };

  const npcSource = {
    name: "SF-QA NPC",
    type: "npc",
    folder: actorFolder.id,
    flags: FIXTURE_FLAG,
    system: {
      // Hero Dice intentionally omitted: H5 checks the schema default.
      attributes: { hp: { value: 12, max: 12 }, dr: 1, movement: 3 },
      abilities: { str: { dc: 14 } },
      skills: { stealth: { dc: 12 }, melee: { dc: 11 } },
      details: { biography: biographyWithLink, size: "medium" },
      stance: "hostile",
      combat: { attacks: [{ name: "SF-QA Strike", damage: "1d6", skill: "melee" }] }
    }
  };

  const createdActors = await Actor.createDocuments([characterSource, npcSource]);

  const summary = [...createdItems, ...createdActors].map((document) => ({
    name: document.name,
    type: document.type,
    uuid: document.uuid
  }));
  console.table(summary);
  ui.notifications.info(
    `SF-QA fixtures: deleted ${deletedCount}, created ${createdItems.length} items and ${createdActors.length} actors in "${FOLDER_NAME}".`
  );
})();
