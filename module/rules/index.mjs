/**
 * Entry point for the pure rules module (E05). Re-exports every rules function so callers
 * can `import { resolveOutcome } from "../rules/index.mjs"`. No Foundry globals.
 */
export * from "./checks.mjs";
export * from "./character.mjs";
export * from "./damage.mjs";
export * from "./hero-dice.mjs";
