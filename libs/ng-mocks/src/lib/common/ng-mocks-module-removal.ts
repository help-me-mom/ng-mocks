import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';

type GetterValues = Map<object, Map<string, unknown>>;

// The token comparison and the full comparison must see the same wrapper and provider list.
const readGetter = (entry: object, field: string, getters: GetterValues) => {
  const fields = getters.get(entry) ?? new Map<string, unknown>();
  if (!fields.has(field)) {
    fields.set(field, (entry as Record<string, unknown>)[field]);
    getters.set(entry, fields);
  }
  return fields.get(field);
};

type Comparison = 'references' | 'values';

// Compare whole entries as TestBed does, including copies of a wrapper or group.
const createEntryKey = (getters: GetterValues, comparison: Comparison) => {
  const references = new Map<unknown, number>();
  return (entry: unknown) => {
    // A token with a factory references itself. TestBed numbers repeated objects within each entry.
    const objects = new Map<object, number>();
    const parents: object[] = [];
    return JSON.stringify(entry, function (this: object, _, value) {
      if (value && typeof value === 'object') {
        // When comparing by value only a cycle needs a back reference.
        if (comparison === 'values') {
          while (parents.length > 0 && parents[parents.length - 1] !== this) {
            parents.pop();
          }
        }
        if (objects.has(value) && (comparison === 'references' || parents.indexOf(value) !== -1)) {
          return `ɵobj#${objects.get(value)}`;
        }
        objects.set(value, objects.size);
        parents.push(value);
        // Preserve key order and read the rest of the recipe only for a matching group.
        const fields = getters.get(value);
        if (fields) {
          const copy = {};
          for (const field of Object.keys(value)) {
            coreDefineProperty(copy, field, fields.has(field) ? fields.get(field) : value[field], true);
          }
          // JSON visits the copy as the parent. Its children can still reference the original.
          parents.push(copy);
          return copy;
        }
      }
      if (typeof value === 'function') {
        if (!references.has(value)) {
          references.set(value, references.size);
        }
        return `function#${references.get(value)}`;
      }
      return value;
    });
  };
};

// Check the group and its tokens before comparing complete recipes. Reading
// the original factory of an unrelated, mocked provider can run user code.
const removalTokens = (entry: unknown, tokens: unknown[], getters: GetterValues): void => {
  if (Array.isArray(entry)) {
    tokens.push(entry.length);
    for (const child of entry) {
      removalTokens(child, tokens, getters);
    }
  } else if (entry && typeof entry === 'object' && 'provide' in entry) {
    const descriptor = helperExtractPropertyDescriptor(entry, 'provide');
    tokens.push(!descriptor || descriptor.get ? readGetter(entry, 'provide', getters) : descriptor.value);
  } else if (entry && typeof entry === 'object') {
    // Wrapped imports can have the same module and different providers.
    const module = Object.getOwnPropertyDescriptor(entry, 'ngModule');
    const field = module ? 'providers' : 'ɵproviders';
    const providers = Object.getOwnPropertyDescriptor(entry, field);
    tokens.push(module?.get ? readGetter(entry, 'ngModule', getters) : module?.value);
    const list = providers?.get ? readGetter(entry, field, getters) : providers?.value;
    if (list !== undefined) {
      removalTokens(list, tokens, getters);
    }
  } else {
    tokens.push(entry);
  }
};

export const matchRemoval = (entries?: readonly unknown[], comparison: Comparison = 'references') => {
  if (!entries?.length) {
    return undefined;
  }
  const getters: GetterValues = new Map();
  const key = createEntryKey(getters, comparison);
  const token = (entry: unknown) => {
    getters.clear();
    const group: unknown[] = [];
    removalTokens(entry, group, getters);
    return key(group);
  };
  const tokens = new Set<string>();
  const values = new Set<string>();
  const kinds = new Set<string>();
  for (const entry of entries) {
    kinds.add(typeof entry);
    tokens.add(token(entry));
    values.add(key(entry));
  }
  return (entry: unknown) => {
    // A class cannot match a recipe, even when its token is a getter.
    if (!kinds.has(typeof entry)) {
      return false;
    }
    return tokens.has(token(entry)) && values.has(key(entry));
  };
};
