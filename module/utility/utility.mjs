import { SYSTEM_ID } from "../constants.mjs";

/**
 * True when the user turned on the "debug logging" client setting.
 * Before `init` registers it (or outside Foundry) logging stays off.
 * @returns {boolean}
 */
function isDebugLogging() {
  try {
    return game.settings.get(SYSTEM_ID, "debugLogging") === true;
  } catch {
    return false;
  }
}

/**
 * Log a debug message with the system prefix when debug logging is on.
 * Turn it on in Game Settings → Storyform → Debug logging; it takes effect
 * immediately (the setting is read on every call).
 * @param {string} message  Text to log.
 * @param {...*} args       Extra values passed through to console.log.
 */
export function log(message, ...args) {
  if (isDebugLogging()) {
    console.log(`Storyform | ${message}`, ...args);
  }
}
