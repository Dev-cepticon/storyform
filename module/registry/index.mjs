/**
 * Entry point for the registry data (schema contract v1, docs/SCHEMA.md §7–8): item property
 * and status definitions. Plain frozen data, no Foundry globals; `module/config.mjs` exposes it
 * on CONFIG.STORYFORM at init.
 */
export * from "./properties.mjs";
export * from "./statuses.mjs";
