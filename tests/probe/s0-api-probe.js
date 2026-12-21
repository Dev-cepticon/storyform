/**
 * Sprint 0 API probe (PO session A). Read-only: changes no data.
 * Seven checks (P1-P7).
 *
 * HOW TO USE
 *   Open a world running Storyform, log in as GM, press F12, paste this
 *   whole file into the Console and press Enter. Copy the printed table
 *   (right-click > Copy object, or a screenshot) into the S0-03 results.
 *
 * WHAT EACH LINE TELLS US
 *   P1 build      Foundry build and system version under test (expect 351).
 *   P2 dropItem   Source head of core ActorSheetV2#_onDropItem. "(event, item)"
 *                 means v13 passes the Item document; "(event, data)" means
 *                 drop data. Decides the S0-09 override signature.
 *   P3 editImage  Whether core DocumentSheetV2 already ships an `editImage`
 *                 action. true: delete our override (S0-10); false: keep it.
 *   P3b editImage on sheets
 *                 The same check on ActorSheetV2 and ItemSheetV2 (DEFAULT_OPTIONS
 *                 is per class, so P3 alone can give a false "false"), plus the
 *                 merged options of the first open document sheet. Before
 *                 pasting, open ONE weapon or character sheet (NOT a race
 *                 sheet: our race sheet adds its own editImage, which would
 *                 give a false "true"). With no sheet open it reads "no sheet".
 *   P4 concat     Renders core `{{concat "a" "b"}}`. On 0.2.5 expect
 *                 "ab[object Object]" (bug B1); on 0.2.6 expect "ab".
 *   P5 arrayCast  Cleans an index-keyed object through the real weapon
 *                 `properties` ArrayField, as a form submit does. A 2-item
 *                 array with both names means deleting the weapon/armor
 *                 `_processFormData` overrides is safe (S0-05). Anything
 *                 else (object, empty, missing description) means keep a
 *                 small sync override.
 *   P6 processForm
 *                 Source head of core DocumentSheetV2#_processFormData: the
 *                 argument list our S0-05 override must match.
 *   P7 objectCast Cleans a NON-index-keyed object ({name, description}) through
 *                 the class `oncePerturn` ArrayField, which is what the old
 *                 class/background templates submitted. "[]" or an error
 *                 confirms the S0-06 data-loss mechanism.
 */
const probe = {};
probe.P1_build = `${game.release.generation}.${game.release.build} / storyform ${game.system.version}`;
probe.P2_dropItem = String(foundry.applications.sheets.ActorSheetV2.prototype._onDropItem).slice(0, 80);
probe.P3_editImage = "editImage" in (foundry.applications.api.DocumentSheetV2.DEFAULT_OPTIONS.actions ?? {});
probe.P3b_editImageOnSheets = ["ActorSheetV2", "ItemSheetV2"].map(c => `${c}:${"editImage" in (foundry.applications.sheets[c].DEFAULT_OPTIONS.actions ?? {})}`).join(" ")
  + ` open:${(s => s ? "editImage" in s.options.actions : "no sheet")([...foundry.applications.instances.values()].find(a => a instanceof foundry.applications.api.DocumentSheetV2))}`;
probe.P4_concat = Handlebars.compile('{{concat "a" "b"}}')({});
probe.P5_arrayCast = JSON.stringify(CONFIG.Item.dataModels.weapon.schema.fields.properties.clean({ 0: { name: "x" }, 1: { name: "y", description: "d" } }));
probe.P6_processForm = String(foundry.applications.api.DocumentSheetV2.prototype._processFormData).slice(0, 80);
try { probe.P7_objectCast = JSON.stringify(CONFIG.Item.dataModels.class.schema.fields.oncePerturn.clean({ name: "x", description: "y" })); }
catch (err) { probe.P7_objectCast = `error: ${err.message}`; }
console.table(probe);
