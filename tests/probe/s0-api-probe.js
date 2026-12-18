/**
 * Sprint 0 API probe (PO session A). Read-only: changes no data.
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
 *   P4 concat     Renders core `{{concat "a" "b"}}`. On 0.2.5 expect
 *                 "ab[object Object]" (bug B1); on 0.2.6 expect "ab".
 *   P5 arrayCast  Cleans an index-keyed object through the real weapon
 *                 `properties` ArrayField, as a form submit does. A 2-item
 *                 array with both names means deleting the weapon/armor
 *                 `_processFormData` overrides is safe (S0-05). Anything
 *                 else (object, empty, missing description) means keep a
 *                 small sync override.
 */
const probe = {};
probe.P1_build = `${game.release.generation}.${game.release.build} / storyform ${game.system.version}`;
probe.P2_dropItem = String(foundry.applications.sheets.ActorSheetV2.prototype._onDropItem).slice(0, 80);
probe.P3_editImage = "editImage" in (foundry.applications.api.DocumentSheetV2.DEFAULT_OPTIONS.actions ?? {});
probe.P4_concat = Handlebars.compile('{{concat "a" "b"}}')({});
probe.P5_arrayCast = JSON.stringify(CONFIG.Item.dataModels.weapon.schema.fields.properties.clean({ 0: { name: "x" }, 1: { name: "y", description: "d" } }));
console.table(probe);
