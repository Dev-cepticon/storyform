/**
 * Loads each data model's schema in Node by importing the model with a minimal stand-in
 * for `foundry.data.fields`. The stand-in only records structure (SchemaField children,
 * ArrayField elements); it does not validate. Used to check that every
 * `name="system.…"` in a template points at a real schema path.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Base of the stand-in field classes. Keeps the options so checks could read them later. */
class StubField {
  constructor(options = {}) {
    this.options = options;
  }
}

/** Stand-in for SchemaField: `fields` maps child names to fields. */
class StubSchemaField extends StubField {
  constructor(fields = {}, options = {}) {
    super(options);
    this.fields = fields;
  }
}

/** Stand-in for ArrayField/SetField: `element` is the field of each entry. */
class StubArrayField extends StubField {
  constructor(element, options = {}) {
    super(options);
    this.element = element;
  }
}

/** Any field class the models ask for; unknown names become plain leaf fields. */
const stubFields = new Proxy(
  { SchemaField: StubSchemaField, ArrayField: StubArrayField, SetField: StubArrayField },
  {
    get(known, name) {
      if (!(name in known)) known[name] = class extends StubField {};
      return known[name];
    }
  }
);

/**
 * Imports the given model files and returns their schemas as stub SchemaFields.
 * @param {string} root
 * @param {Record<string,string>} modelFiles  document type → repo-relative model file
 * @returns {Promise<Record<string, StubSchemaField>>}
 */
export async function loadSchemas(root, modelFiles) {
  const hadFoundry = "foundry" in globalThis;
  const previousFoundry = globalThis.foundry;
  globalThis.foundry = {
    data: { fields: stubFields },
    abstract: { TypeDataModel: class {}, DataModel: class {} }
  };
  try {
    const schemas = {};
    for (const [type, file] of Object.entries(modelFiles)) {
      const module = await import(pathToFileURL(path.join(root, file)).href);
      schemas[type] = new StubSchemaField(module.default.defineSchema());
    }
    return schemas;
  } finally {
    if (hadFoundry) globalThis.foundry = previousFoundry;
    else delete globalThis.foundry;
  }
}

/**
 * True when `segments` (after "system.") resolve in `field`. A segment of "*" stands for a
 * Handlebars expression: it matches any child of a SchemaField or any ArrayField index.
 */
export function resolvesInSchema(field, segments) {
  if (segments.length === 0) return true;
  const [head, ...rest] = segments;
  if (field instanceof StubSchemaField) {
    if (head === "*")
      return Object.values(field.fields).some((child) => resolvesInSchema(child, rest));
    return head in field.fields && resolvesInSchema(field.fields[head], rest);
  }
  if (field instanceof StubArrayField) {
    return (head === "*" || /^\d+$/.test(head)) && resolvesInSchema(field.element, rest);
  }
  return false;
}
