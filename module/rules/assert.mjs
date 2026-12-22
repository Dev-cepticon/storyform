/**
 * Argument checks shared by the pure rules module. Bad arguments are programmer errors, so
 * these throw (BEST_PRACTICES §4). Internal to module/rules/; not re-exported by index.mjs.
 */

/**
 * Throw unless `value` is an integer.
 * @param {string} name  Parameter name, for the error message.
 * @param {*} value
 * @throws {TypeError}
 */
export function assertInteger(name, value) {
  if (!Number.isInteger(value)) throw new TypeError(`${name} must be an integer, got ${value}`);
}

/**
 * Throw unless `value` is an integer of 0 or more.
 * @param {string} name
 * @param {*} value
 * @throws {TypeError|RangeError}
 */
export function assertNonNegativeInteger(name, value) {
  assertInteger(name, value);
  if (value < 0) throw new RangeError(`${name} cannot be negative, got ${value}`);
}

/**
 * Sum a list of integer modifiers, checking each one.
 * @param {string} name        Parameter name, for the error message.
 * @param {number[]} modifiers
 * @returns {number}
 * @throws {TypeError}
 */
export function sumIntegers(name, modifiers) {
  let sum = 0;
  for (const modifier of modifiers) {
    assertInteger(name, modifier);
    sum += modifier;
  }
  return sum;
}
