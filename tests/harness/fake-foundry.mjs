/**
 * A deliberately small, strict stand-in for the Foundry v13 browser globals (`game`, `ui`,
 * `Hooks`, `foundry.utils`, `Item`, `Actor`, `Folder`, …), so the macros and console snippets
 * the PO runs can be executed in Node before a session (DoD 9, PO-session readiness).
 *
 * WHAT IT PROVES: the script runs to the end against a fake world with no ReferenceError or
 * TypeError, and touches only API names this fake knows. Sprint 0's `documentClass.collection`
 * bug would have thrown here.
 * WHAT IT DOES NOT PROVE: Foundry behaviour. No validation, no data models, no rendering, no
 * database, no permissions beyond `game.user.isGM`. The system API (`game.storyform.*`) is
 * recorded, not run. Anything that depends on real Foundry is a "first live run — PO" step.
 *
 * Strictness: reading a property the fake doesn't define on `game`, `ui` or a document class
 * throws, naming the property, so an API typo fails instead of silently returning undefined.
 * When a script legitimately needs a new API, add it here on purpose.
 */

/** Throws on reads of unknown properties. `then` stays undefined so objects aren't thenables. */
function strict(target, label) {
  return new Proxy(target, {
    get(object, property, receiver) {
      if (typeof property === "symbol" || property === "then" || property in object) {
        return Reflect.get(object, property, receiver);
      }
      throw new TypeError(
        `harness: ${label}.${String(property)} is not faked (check the API name, or add it to the fake on purpose)`
      );
    }
  });
}

// ── foundry.utils ────────────────────────────────────────────────
const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const deepClone = (value) => (value === undefined ? undefined : structuredClone(value));
function getProperty(object, path) {
  return path.split(".").reduce((node, key) => (node == null ? undefined : node[key]), object);
}
function setProperty(object, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  let node = object;
  for (const key of keys) {
    if (!isPlainObject(node[key]) && !Array.isArray(node[key])) node[key] = {};
    node = node[key];
  }
  node[last] = value;
  return true;
}
function expandObject(flat) {
  const out = {};
  for (const [key, value] of Object.entries(flat))
    setProperty(out, key, isPlainObject(value) ? expandObject(value) : value);
  return out;
}
function flattenObject(object, prefix = "", out = {}) {
  for (const [key, value] of Object.entries(object)) {
    if (isPlainObject(value) && Object.keys(value).length > 0)
      flattenObject(value, `${prefix}${key}.`, out);
    else out[`${prefix}${key}`] = value;
  }
  return out;
}
function mergeObject(original, other = {}, { inplace = true } = {}) {
  const target = inplace ? original : deepClone(original);
  for (const [key, value] of Object.entries(expandObject(other))) {
    if (isPlainObject(value) && isPlainObject(target[key])) mergeObject(target[key], value);
    else target[key] = deepClone(value);
  }
  return target;
}
export const fakeUtils = Object.freeze({
  deepClone,
  getProperty,
  setProperty,
  expandObject,
  flattenObject,
  mergeObject,
  isEmpty: (v) => v == null || Object.keys(v).length === 0
});

// ── Collections and documents ────────────────────────────────────
let idCounter = 0;
const newId = () => `harness${String(++idCounter).padStart(9, "0")}`;

/** Foundry's Collection: a Map that iterates values and has array-style helpers. */
export class FakeCollection extends Map {
  constructor(documentName, entries = []) {
    super(entries.map((document) => [document.id, document]));
    this.documentName = documentName;
  }
  [Symbol.iterator]() {
    return this.values();
  }
  get contents() {
    return [...this.values()];
  }
  get size() {
    return super.size;
  }
  filter(fn) {
    return this.contents.filter(fn);
  }
  find(fn) {
    return this.contents.find(fn);
  }
  map(fn) {
    return this.contents.map(fn);
  }
  some(fn) {
    return this.contents.some(fn);
  }
  reduce(fn, initial) {
    return this.contents.reduce(fn, initial);
  }
  getName(name) {
    return this.find((document) => document.name === name);
  }
  get(id) {
    return super.get(id);
  }
}

/** Common document behaviour. Subclasses set `documentName` and the world collection. */
class FakeDocument {
  static documentName = "Document";
  constructor(data = {}, { parent = null, collection = null } = {}) {
    this._source = deepClone({ _id: data._id ?? newId(), flags: {}, ...data });
    this.parent = parent;
    this._collection = collection;
  }
  get id() {
    return this._source._id;
  }
  get _id() {
    return this._source._id;
  }
  get name() {
    return this._source.name;
  }
  get type() {
    return this._source.type;
  }
  get system() {
    return this._source.system ?? (this._source.system = {});
  }
  get flags() {
    return this._source.flags;
  }
  get folder() {
    return this._source.folder ?? null;
  }
  get img() {
    return this._source.img;
  }
  get documentName() {
    return this.constructor.documentName;
  }
  get uuid() {
    return this.parent
      ? `${this.parent.uuid}.${this.documentName}.${this.id}`
      : `${this.documentName}.${this.id}`;
  }
  getFlag(scope, key) {
    return getProperty(this.flags, `${scope}.${key}`);
  }
  async setFlag(scope, key, value) {
    return this.update({ [`flags.${scope}.${key}`]: value });
  }
  toObject() {
    return deepClone(this._source);
  }
  async update(changes = {}) {
    mergeObject(this._source, changes);
    FakeDocument.log.push({
      action: "update",
      documentName: this.documentName,
      name: this.name,
      changes: deepClone(changes)
    });
    return this;
  }
  async delete() {
    this._collection?.delete(this.id);
    FakeDocument.log.push({ action: "delete", documentName: this.documentName, name: this.name });
    return this;
  }
  static async create(data, options = {}) {
    return (await this.createDocuments([data], options))[0];
  }
  static async createDocuments(dataList = [], { parent = null } = {}) {
    const collection = parent
      ? parent.getEmbeddedCollection(this.documentName)
      : this._worldCollection();
    return dataList.map((data) => {
      const document = new this(data, { parent, collection });
      collection.set(document.id, document);
      FakeDocument.log.push({
        action: "create",
        documentName: this.documentName,
        name: document.name
      });
      return document;
    });
  }
  static async deleteDocuments(ids = [], { parent = null } = {}) {
    const collection = parent
      ? parent.getEmbeddedCollection(this.documentName)
      : this._worldCollection();
    return Promise.all(ids.map((id) => collection.get(id)?.delete()));
  }
  static _worldCollection() {
    throw new TypeError(`harness: ${this.documentName} has no world collection`);
  }
}
FakeDocument.log = [];

/** Document classes are wrapped so reading an unknown static (e.g. `Item.collection`) throws. */
function strictClass(cls) {
  return new Proxy(cls, {
    get(target, property, receiver) {
      if (
        typeof property === "symbol" ||
        property in target ||
        property === "then" ||
        property === "prototype"
      ) {
        return Reflect.get(target, property, receiver);
      }
      throw new TypeError(
        `harness: ${target.documentName}.${String(property)} is not faked (check the API name, or add it to the fake on purpose)`
      );
    }
  });
}

// ── The environment ──────────────────────────────────────────────
/** Settings the fake knows, with defaults. Reading any other key throws, as Foundry does. */
const DEFAULT_SETTINGS = {
  "storyform.schemaVersion": 0,
  "storyform.debugLogging": false,
  "core.rollMode": "publicroll"
};

/** System API names that exist on `game.storyform`. Calls are recorded, not run. */
export const SYSTEM_API = Object.freeze([
  "rollSkill",
  "rollAttack",
  "rollAbilityCheck",
  "migrateWorld"
]);

/**
 * Builds a fresh fake world. Nothing is shared between environments.
 * @param {{isGM?: boolean, systemVersion?: string, settings?: object}} [options]
 */
export function createFakeEnvironment({
  isGM = true,
  systemVersion = "0.2.6",
  settings = {}
} = {}) {
  FakeDocument.log = [];
  const notifications = [];
  const hookCalls = [];
  const apiCalls = [];
  const settingValues = { ...DEFAULT_SETTINGS, ...settings };

  const collections = {
    Actor: new FakeCollection("Actor"),
    Item: new FakeCollection("Item"),
    Folder: new FakeCollection("Folder"),
    Scene: new FakeCollection("Scene"),
    Macro: new FakeCollection("Macro"),
    User: new FakeCollection("User")
  };

  class Item extends FakeDocument {
    static documentName = "Item";
    static _worldCollection() {
      return collections.Item;
    }
  }
  class Folder extends FakeDocument {
    static documentName = "Folder";
    static _worldCollection() {
      return collections.Folder;
    }
    get contents() {
      return [...collections.Actor, ...collections.Item].filter(
        (document) => document.folder === this.id
      );
    }
  }
  class Actor extends FakeDocument {
    static documentName = "Actor";
    static _worldCollection() {
      return collections.Actor;
    }
    constructor(data = {}, options = {}) {
      super({ ...data, items: undefined }, options);
      this.items = new FakeCollection("Item");
      for (const itemData of data.items ?? []) {
        const item = new Item(itemData, { parent: this, collection: this.items });
        this.items.set(item.id, item);
      }
    }
    getEmbeddedCollection(name) {
      if (name !== "Item") throw new TypeError(`harness: Actor embedded ${name} is not faked`);
      return this.items;
    }
    get itemTypes() {
      const byType = {};
      for (const item of this.items) (byType[item.type] ??= []).push(item);
      return byType;
    }
    async createEmbeddedDocuments(name, dataList) {
      return Item.createDocuments(dataList, { parent: this });
    }
    async deleteEmbeddedDocuments(name, ids) {
      return Item.deleteDocuments(ids, { parent: this });
    }
    toObject() {
      return { ...super.toObject(), items: this.items.map((item) => item.toObject()) };
    }
  }
  class Scene extends FakeDocument {
    static documentName = "Scene";
    static _worldCollection() {
      return collections.Scene;
    }
    constructor(data = {}, options = {}) {
      super({ ...data, tokens: undefined }, options);
      this.tokens = new FakeCollection(
        "Token",
        (data.tokens ?? []).map((tokenData) => new Token(tokenData, { parent: this }))
      );
    }
  }
  /** Tokens: a linked token's actor is the world actor; an unlinked one gets its own synthetic copy. */
  class Token extends FakeDocument {
    static documentName = "Token";
    get actorLink() {
      return this._source.actorLink === true;
    }
    get actor() {
      const base = collections.Actor.get(this._source.actorId);
      if (!base || this.actorLink) return base ?? null;
      this._syntheticActor ??= new Actor(
        mergeObject(base.toObject(), this._source.delta ?? {}, { inplace: false }),
        { parent: this }
      );
      return this._syntheticActor;
    }
  }

  const game = strict(
    {
      system: strict({ id: "storyform", version: systemVersion }, "game.system"),
      release: strict({ generation: 13, build: 351 }, "game.release"),
      user: strict(
        { id: "harnessUser00001", isGM, name: isGM ? "Gamemaster" : "Player" },
        "game.user"
      ),
      actors: collections.Actor,
      items: collections.Item,
      folders: collections.Folder,
      scenes: collections.Scene,
      macros: collections.Macro,
      users: collections.User,
      collections: strict({ get: (documentName) => collections[documentName] }, "game.collections"),
      settings: strict(
        {
          get(scope, key) {
            const id = `${scope}.${key}`;
            if (!(id in settingValues))
              throw new Error(`harness: "${id}" is not a registered game setting`);
            return settingValues[id];
          },
          async set(scope, key, value) {
            settingValues[`${scope}.${key}`] = value;
            return value;
          },
          register(scope, key, config) {
            settingValues[`${scope}.${key}`] = config?.default;
          }
        },
        "game.settings"
      ),
      i18n: strict(
        {
          localize: (key) => key,
          format: (key, data = {}) => `${key} ${JSON.stringify(data)}`,
          has: () => true,
          lang: "en"
        },
        "game.i18n"
      ),
      get data() {
        return {
          items: collections.Item.map((item) => item.toObject()),
          actors: collections.Actor.map((actor) => actor.toObject())
        };
      },
      storyform: strict(
        Object.fromEntries(
          SYSTEM_API.map((name) => [
            name,
            async (...args) => {
              apiCalls.push({ name, args });
              return {};
            }
          ])
        ),
        "game.storyform"
      )
    },
    "game"
  );

  const notify = (level) => (message) => {
    notifications.push({ level, message: String(message) });
    return { id: notifications.length };
  };
  const ui = strict(
    {
      notifications: strict(
        { info: notify("info"), warn: notify("warn"), error: notify("error") },
        "ui.notifications"
      )
    },
    "ui"
  );

  let hookId = 0;
  const hookHandlers = new Map();
  const Hooks = strict(
    {
      on(name, fn) {
        hookCalls.push({ action: "on", name });
        hookHandlers.set(++hookId, { name, fn });
        return hookId;
      },
      once(name, fn) {
        return this.on(name, fn);
      },
      off(name, idOrFn) {
        hookCalls.push({ action: "off", name });
        for (const [id, entry] of hookHandlers)
          if (id === idOrFn || entry.fn === idOrFn) hookHandlers.delete(id);
      },
      callAll(name, ...args) {
        for (const entry of hookHandlers.values()) if (entry.name === name) entry.fn(...args);
        return true;
      }
    },
    "Hooks"
  );

  /** Minimal DOM: no Foundry UI exists, so lookups find nothing. */
  const fakeDocumentObject = strict(
    {
      querySelector: () => null,
      querySelectorAll: () => [],
      body: { classList: [], parentElement: null, tagName: "BODY", id: "" }
    },
    "document"
  );

  /** Console output is captured, not printed, so test runs stay quiet; read it from `consoleLines`. */
  const consoleLines = [];
  const record =
    (level) =>
    (...args) =>
      consoleLines.push({ level, args });
  const fakeConsole = {
    log: record("log"),
    info: record("info"),
    warn: record("warn"),
    error: record("error"),
    debug: record("debug"),
    table: record("table")
  };

  const globals = {
    console: fakeConsole,
    game,
    ui,
    Hooks,
    CONFIG: { STORYFORM: {}, Actor: {}, Item: {} },
    foundry: strict({ utils: strict({ ...fakeUtils }, "foundry.utils") }, "foundry"),
    Item: strictClass(Item),
    Actor: strictClass(Actor),
    Folder: strictClass(Folder),
    Scene: strictClass(Scene),
    Handlebars: strict({ compile: () => () => "" }, "Handlebars"),
    document: fakeDocumentObject,
    getComputedStyle: () => ({ getPropertyValue: () => "" })
  };

  return {
    globals,
    collections,
    notifications,
    hookCalls,
    apiCalls,
    consoleLines,
    settingValues,
    log: FakeDocument.log,
    classes: { Item, Actor, Folder, Scene }
  };
}

/**
 * Runs `code` as the body of an async function with the fake globals installed, waits for
 * promise chains started by the code (e.g. `.then(...)`) to settle, then removes the globals.
 * @returns {Promise<{error: Error | null}>} the first error thrown or rejected, or null.
 */
export async function runWithFakeGlobals(env, code) {
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const saved = {};
  for (const [name, value] of Object.entries(env.globals)) {
    saved[name] = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
  let firstError = null;
  const onRejection = (reason) => {
    firstError ??= reason instanceof Error ? reason : new Error(String(reason));
  };
  process.on("unhandledRejection", onRejection);
  try {
    await new AsyncFunction(code)();
    for (let tick = 0; tick < 20; tick++) await new Promise((resolve) => setImmediate(resolve));
  } catch (error) {
    firstError ??= error;
  } finally {
    process.off("unhandledRejection", onRejection);
    for (const [name, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
  return { error: firstError };
}
