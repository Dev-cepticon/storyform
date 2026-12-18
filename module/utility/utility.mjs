/**
 * Console debug logging switch.
 * Off for releases: per-sheet and per-prepare logging floods the console and
 * costs time in large worlds (bug B16). A user-facing setting replaces this
 * constant in E04.
 */
const DEBUG = false;

/**
 * Log a debug message with the system prefix when debug logging is on.
 * @param {string} message  Text to log.
 * @param {...*} args       Extra values passed through to console.log.
 */
export function log(message, ...args) {
    if (DEBUG) {
        console.log(`Storyform | ${message}`, ...args);
    }
}
