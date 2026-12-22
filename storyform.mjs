import CharacterData from "./module/data/actor-character.mjs";
import NpcData from "./module/data/actor-npc.mjs";
import WeaponData from "./module/data/item-weapon.mjs";
import ArmorData from "./module/data/item-armor.mjs";
import ClassData from "./module/data/item-class.mjs";
import RaceData from "./module/data/item-race.mjs";
import BackgroundData from "./module/data/item-background.mjs";
import DerpData from "./module/data/item-derp.mjs";

import StoryformCharacterSheet
  from "./module/sheets/actor-character-sheet.mjs";
import StoryformNpcSheet
  from "./module/sheets/actor-npc-sheet.mjs";
import StoryformWeaponSheet
  from "./module/sheets/item-weapon-sheet.mjs";
import StoryformArmorSheet
  from "./module/sheets/item-armor-sheet.mjs";
import StoryformClassSheet
  from "./module/sheets/item-class-sheet.mjs";
import StoryformRaceSheet
  from "./module/sheets/item-race-sheet.mjs";
import StoryformBackgroundSheet
  from "./module/sheets/item-background-sheet.mjs";
import StoryformDerpSheet
  from "./module/sheets/item-derp-sheet.mjs";

import { rollSkill, rollAttack, rollAbilityCheck }
  from "./module/rolls/skill-roll.mjs";

import { log } from "./module/utility/utility.mjs";
import { registerSystemConfig } from "./module/config.mjs";
import { registerSettings } from "./module/settings.mjs";
import { migrateWorld, migrateWorldIfNeeded } from "./module/migrations/runner.mjs";
import { ACTOR_TYPES, ITEM_TYPES } from "./module/constants.mjs";

// ── Initialization Hook ────────────────────────────────────
Hooks.once("init", () => {
  // Config and settings first: data models and sheets read them. CONFIG is
  // built here (not at i18nInit) with i18n keys, so modules can extend it at
  // init and labels are localized at render time.
  registerSystemConfig();
  registerSettings();
  log("Initializing system");

  log("Preloading templates and registering helpers...");
  preloadHandlebarsTemplates();
  registerHandlebarsHelpers();

  // Effects on owned items apply to the actor directly, not by copying them onto the
  // actor (the v11+ model). The modifier pipeline reads `actor.appliedEffects` (S1-07).
  CONFIG.ActiveEffect.legacyTransferral = false;

  // ── Data Models ───────────────────────────────────────────
  log("Registering Actor and Item Data Models...");
  CONFIG.Actor.dataModels = {
    character: CharacterData,
    npc: NpcData
  };

  CONFIG.Item.dataModels = {
    weapon: WeaponData,
    armor: ArmorData,
    class: ClassData,
    race: RaceData,
    background: BackgroundData,
    derp: DerpData
  };

  // ── Sheet Registration ────────────────────────────────────
  log("Configuring Sheet Registrations...");

  const { Actors: ActorsCollection, Items: ItemsCollection } =
    foundry.documents.collections;

  const actorSheets = [
    [StoryformCharacterSheet, "character", "Character"],
    [StoryformNpcSheet, "npc", "NPC"],
  ];

  ActorsCollection.unregisterSheet("core", foundry.appv1.sheets.ActorSheet, {
    types: [...ACTOR_TYPES]
  });

  for (const [sheet, type, label] of actorSheets) {
    ActorsCollection.registerSheet("storyform", sheet, {
      types: [type],
      makeDefault: true,
      label: `Storyform ${label} Sheet`
    });
  }

  log("Actor sheets registered.");

  ItemsCollection.unregisterSheet("core", foundry.appv1.sheets.ItemSheet, {
    types: [...ITEM_TYPES]
  });

  const itemSheets = [
    [StoryformWeaponSheet, "weapon", "Weapon"],
    [StoryformArmorSheet, "armor", "Armor"],
    [StoryformClassSheet, "class", "Class"],
    [StoryformRaceSheet, "race", "Race"],
    [StoryformBackgroundSheet, "background", "Background"],
    [StoryformDerpSheet, "derp", "Derp"]
  ];

  for (const [sheet, type, label] of itemSheets) {
    ItemsCollection.registerSheet("storyform", sheet, {
      types: [type],
      makeDefault: true,
      label: `Storyform ${label} Sheet`
    });
    log(`Registered ${label} sheet for type: ${type}`);
  }
  log("Initialization complete.");
});

// ── Ready Hook ─────────────────────────────────────────────
Hooks.once("ready", async () => {
  log("Storyform | System ready");

  // Expose roll functions globally so macros can call them.
  // e.g. game.storyform.rollSkill(actor, "stealth")
  game.storyform = {
    rollSkill,
    rollAttack,
    rollAbilityCheck,
    migrateWorld
  };
  log("Global API exposed to game.storyform");

  if (!game.user.isGM) return;
  log("Performing GM-only setup routines...");
  // Data migrations (E07): runs only for the active GM and only when schemaVersion is behind.
  await migrateWorldIfNeeded();

});

// ── Handlebars ────────────────────────────────────────────

function preloadHandlebarsTemplates() {

  log("Loading template partials...");
  const templatePaths = [
    //ITEMS
    //-------COMMON  */
    "systems/storyform/templates/items/parts/item-header.hbs",
    "systems/storyform/templates/items/parts/item-tabs.hbs",
    //-------ORIGINS */
    "systems/storyform/templates/items/item-shell.hbs",
    "systems/storyform/templates/items/parts/config/common-toggles.hbs",
    "systems/storyform/templates/items/parts/config/race-config.hbs",
    "systems/storyform/templates/items/race-main.hbs",
    "systems/storyform/templates/items/parts/origins/origin-modifiers.hbs",
    "systems/storyform/templates/items/parts/origins/origin-herodice.hbs",
    "systems/storyform/templates/items/parts/origins/origin-actions.hbs"
  ];
  return foundry.applications.handlebars.loadTemplates(templatePaths);
}

/**
 * Register the system's own Handlebars helpers.
 *
 * Only helpers that Foundry core does not already provide belong here. Core
 * ships `eq`, `ne`, `and`, `or`, `not`, `concat` and others; registering a
 * helper with the same name replaces it for every template in the world,
 * including core and module templates (bug B1: our 3-argument `concat` broke
 * the core variadic one). Unused helpers were removed in 0.2.6 (S0-04).
 */
function registerHandlebarsHelpers() {

  log("Registering system Handlebars helpers...");

  Handlebars.registerHelper("numRange", function (from, to) {
    const result = [];
    for (let i = from; i <= to; i++) {
      result.push(i);
    }
    return result;
  });
  Handlebars.registerHelper('capitalize', function (string) {
    if (!string || typeof string !== "string") return "";
    return string.charAt(0).toUpperCase() + string.slice(1);
  });

}
