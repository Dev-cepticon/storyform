/**
 * System settings (skeleton, S1-04). Registered at `init`.
 *
 * Optional-rule settings arrive with their features (E25, E53); until then
 * code reads the defaults in `RULES` (constants.mjs).
 */
import { SYSTEM_ID } from "./constants.mjs";

/** Setting keys, so callers never repeat the strings. */
export const SETTINGS = Object.freeze({
  debugLogging: "debugLogging",
  schemaVersion: "schemaVersion"
});

/** Register every Storyform setting. Call once at `init`. */
export function registerSettings() {
  // Per-user console logging for troubleshooting. Read on every log() call,
  // so toggling it takes effect immediately, no reload needed.
  game.settings.register(SYSTEM_ID, SETTINGS.debugLogging, {
    name: "STORYFORM.Settings.DebugLogging.Name",
    hint: "STORYFORM.Settings.DebugLogging.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false
  });

  // Data version of this world, maintained by the migration runner (E07).
  // 0 = never migrated (0.2.6 and older). An integer, not a semver.
  game.settings.register(SYSTEM_ID, SETTINGS.schemaVersion, {
    scope: "world",
    config: false,
    type: Number,
    default: 0
  });
}
