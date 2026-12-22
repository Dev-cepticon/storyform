// ESLint flat config for Storyform.
// System code runs in the browser inside Foundry VTT, which exposes its API as globals.
// Tooling under tools/ and tests/ runs in Node.
import js from "@eslint/js";
import globals from "globals";

/**
 * Globals provided by Foundry VTT v13 at runtime. Read-only: the system must never reassign them.
 * Add to this list only when code genuinely uses a new Foundry global.
 */
const foundryGlobals = {
  foundry: "readonly",
  game: "readonly",
  CONFIG: "readonly",
  CONST: "readonly",
  Hooks: "readonly",
  Handlebars: "readonly",
  ui: "readonly",
  canvas: "readonly",
  Roll: "readonly",
  ChatMessage: "readonly",
  Actor: "readonly",
  Item: "readonly",
  ActiveEffect: "readonly",
  TextEditor: "readonly",
  fromUuid: "readonly",
  fromUuidSync: "readonly",
  Folder: "readonly",
  Macro: "readonly",
  Scene: "readonly"
};

export default [
  {
    ignores: ["node_modules/", "dist/", "packs/", "coverage/", "storyform.css"]
  },
  js.configs.recommended,
  {
    files: ["**/*.mjs", "**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...foundryGlobals }
    },
    rules: {
      // Warn rather than fail so the existing code passes; tighten once the backlog is cleared.
      "no-unused-vars": ["warn", { args: "after-used", argsIgnorePattern: "^_" }],
      "no-console": ["warn", { allow: ["warn", "error"] }],
      eqeqeq: ["error", "always", { null: "ignore" }],
      "prefer-const": "warn"
    }
  },
  {
    // Node tooling: build scripts and unit tests.
    files: ["tools/**/*.mjs", "tests/**/*.test.mjs", "tests/harness/**/*.mjs", "*.config.mjs"],
    languageOptions: {
      globals: { ...globals.node }
    },
    rules: {
      "no-console": "off"
    }
  },
  {
    // Scripts pasted into the Foundry console or a macro (browser + Foundry globals).
    // They report to the console on purpose.
    files: ["tools/macros/**/*.js", "tests/fixtures/**/*.js", "tests/probe/**/*.js"],
    rules: {
      "no-console": "off"
    }
  }
];
