// CharacterData derived values (S1-07/S1-08) with a minimal stub of the Foundry globals the data
// model touches at import and during preparation. Node runs each test file in its own process,
// so these stubs don't leak into other tests.
import { test } from "node:test";
import assert from "node:assert/strict";

const anyField = new Proxy({}, { get: () => class {} });
globalThis.foundry = {
  abstract: {
    TypeDataModel: class {
      prepareBaseData() {}
      prepareDerivedData() {}
    }
  },
  data: { fields: anyField }
};
globalThis.game = { settings: { get: () => false } };

const { default: CharacterData } = await import("../../module/data/actor-character.mjs");

/** A prepared character with the given race ability modifiers and bought skill DCs. */
function prepare({ abilities, raceModifiers = [], skills = {}, effects = [] }) {
  const system = new CharacterData();
  system.abilities = Object.fromEntries(
    Object.entries(abilities).map(([key, dc]) => [key, { dc }])
  );
  system.skills = Object.fromEntries(Object.entries(skills).map(([key, dc]) => [key, { dc }]));
  system.attributes = { hp: { max: 15 }, dr: 0 };
  system.details = {};
  const race = raceModifiers.length
    ? {
        name: "QA Race",
        system: { movement: 4, abilityModifiers: raceModifiers, skillModifiers: [] }
      }
    : undefined;
  system.parent = {
    appliedEffects: effects,
    items: [],
    itemTypes: { race: race ? [race] : [], class: [], background: [] }
  };
  system.prepareBaseData();
  system.prepareDerivedData();
  return system;
}

test("R-04: when a race lowers Dex 14 by 2, then the sheet's Dex pool is 24, not 18", () => {
  const system = prepare({
    abilities: { str: 20, dex: 14, int: 20, cha: 20 },
    raceModifiers: [{ ability: "dex", modifier: -2 }],
    skills: { melee: 14, shooting: 12 }
  });
  assert.equal(system.abilities.dex.total, 12);
  assert.equal(system.abilities.dex.skillPoints, 24);
  assert.equal(system.abilities.dex.skillPointsSpent, 14);
  assert.equal(system.abilities.dex.skillPointsRemaining, 10);
  assert.equal(system.abilities.dex.isOverspent, false);
});

test("R-04 (P4): when a race raises Str, then a spend that fitted before race shows as overspent", () => {
  const system = prepare({
    abilities: { str: 14, dex: 20, int: 20, cha: 20 },
    raceModifiers: [{ ability: "str", modifier: 1 }],
    skills: { brawling: 14, climb: 14, athletics: 14 }
  });
  assert.equal(system.abilities.str.skillPoints, 15);
  assert.equal(system.abilities.str.skillPointsSpent, 18);
  assert.equal(system.abilities.str.isOverspent, true);
});

test("R-05: when race modifiers take an ability below 6, then it is flagged; the stored roll is untouched", () => {
  const system = prepare({
    abilities: { str: 8, dex: 20, int: 20, cha: 20 },
    raceModifiers: [{ ability: "str", modifier: -3 }]
  });
  assert.equal(system.abilities.str.total, 5);
  assert.equal(system.abilities.str.isBelowSoftFloor, true);
  assert.equal(system.abilities.str.dc, 8);
});

test("S1-07 / R-45: when two effects halve Speed 4, then the character's Speed is 1", () => {
  const halve = (uuid) => ({
    uuid,
    name: uuid,
    changes: [{ key: "system.mod.speed.multiplier", value: "0.5" }]
  });
  const system = prepare({
    abilities: { str: 20, dex: 20, int: 20, cha: 20 },
    raceModifiers: [{ ability: "cha", modifier: -1 }],
    effects: [halve("a"), halve("b")]
  });
  assert.equal(system.attributes.movement, 1);
});
