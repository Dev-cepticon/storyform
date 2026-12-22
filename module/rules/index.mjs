/**
 * Entry point for the pure rules module (E05). Re-exports every rules function so callers
 * can `import { resolveOutcome } from "../rules/index.mjs"`. No Foundry globals.
 *
 * Return-shape rule: a function returns a plain number when the number is all a caller needs
 * (e.g. `skillDC`, `effectiveDC`), and an object when it also has to report a flag or a second
 * value (e.g. `abilityDC` → `{ dc, isBelowSoftFloor }`, `gainHeroDice` → `{ value, lost }`).
 */
export * from "./checks.mjs";
export * from "./character.mjs";
export * from "./damage.mjs";
export * from "./hero-dice.mjs";
export * from "./modifiers.mjs";
