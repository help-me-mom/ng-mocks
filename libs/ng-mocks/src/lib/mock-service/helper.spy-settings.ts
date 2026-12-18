import coreDefineProperty from '../common/core.define-property';
import { isReference, ownKeys, readField } from '../common/core.helpers';
import { getGlobalState } from '../common/ng-mocks-universe';

import { isJasmineSpy } from './helper.mock';

const factoryMethods = getGlobalState(
  'mock:factoryMethods',
  () => new WeakMap<object, Map<string | symbol, unknown>>(),
);
const factoryEntries = getGlobalState('mock:factoryEntries', () => new WeakMap<object, Map<unknown, unknown>>());
export const rememberSpyMethods = (spy: object) => {
  const owners = captureSettings(spy, !isJasmineSpy(spy));
  // A factory can share a private key between several fields and collections.
  // Ordinary service fields retain the injected instance.
  const keys = new Set<object>();
  for (const owner of owners.keys()) {
    if (isCollection(owner)) {
      for (const [key] of entriesOf(owner)) {
        if (key && typeof key === 'object' && !isSettingContainer(key)) {
          keys.add(key);
        }
      }
    }
  }
  const isFactoryValue = (value: unknown) =>
    typeof value === 'function' || typeof value === 'symbol' || (isReference(value) && keys.has(value));
  for (const owner of owners.keys()) {
    if (isCollection(owner)) {
      const entries = new Map<unknown, unknown>();
      for (const [key, value] of entriesOf(owner)) {
        entries.set(key, isFactoryValue(value) ? value : undefined);
      }
      factoryEntries.set(owner, entries);
    }
    const methods = new Map<string | symbol, unknown>();
    for (const key of ownKeys(owner)) {
      const value = readField(owner, key);
      if (isFactoryValue(value)) {
        methods.set(key, value);
      }
    }
    factoryMethods.set(owner, methods);
  }
};

type Collection = Map<unknown, unknown> | Set<unknown>;
const entriesOf = (value: Collection) =>
  value instanceof Map ? Map.prototype.entries.call(value) : Set.prototype.entries.call(value);

// Proxies and generated collection mocks have the prototype but no native storage.
const isCollection = (value: object): value is Collection => {
  if (!(value instanceof Map || value instanceof Set)) {
    return false;
  }
  try {
    entriesOf(value);
    return true;
  } catch {
    return false;
  }
};

// A test can store the same external key in a field before or after its collection.
const externalKeys = (settings: ReturnType<typeof captureSettings>) => {
  const keys = new Map<unknown, unknown>();
  for (const owner of settings.keys()) {
    if (isCollection(owner)) {
      for (const [key] of entriesOf(owner)) {
        if (isReference(key) && !factoryMethods.has(key)) {
          keys.set(key, key);
        }
      }
    }
  }
  return keys;
};

const customSettings = (value: object) => factoryMethods.has(value) && !isJasmineSpy(value);

export const snapshotSettings = (source: object) => {
  // Custom factories can close over their own settings object. Keep that
  // object local and transfer writable settings without invoking getters.
  const settings = captureSettings(source, customSettings(source));
  const keys = externalKeys(settings);
  // Capture nested defaults before MockInstance can edit them in place.
  const snapshot = new Map(keys);
  for (const [owner, fields] of settings) {
    if (Array.isArray(owner)) {
      fields.set('length', owner.length);
    }
    for (const [key, setting] of fields) {
      if (owner !== source || setting instanceof Map || setting instanceof Set) {
        fields.set(key, copySetting(setting, snapshot));
      }
    }
  }
  return (target: object) => {
    const copies = new Map(keys);
    const defaults = settings.get(source)!;
    if (factoryMethods.has(target)) {
      removeMissingSettings(target, defaults);
    }
    // A collection can precede its key in the factory result. Connect both
    // identities before replaying entries added after injection.
    for (const [key, value] of defaults) {
      if (isReference(value) && factoryMethods.has(value) && !isCollection(value)) {
        copies.set(snapshot.get(value) ?? value, readField(target, key));
      } else if (value !== undefined && factoryMethods.get(source)?.get(key) === value) {
        copies.set(value, readField(target, key));
      }
    }
    for (const [key, value] of defaults) {
      const current = readField(target, key);
      if (
        value &&
        typeof value === 'object' &&
        current &&
        typeof current === 'object' &&
        !isCollection(value) &&
        !keys.has(value)
      ) {
        const fields = settings.get(value)!;
        if (factoryMethods.has(current)) {
          removeMissingSettings(current, fields);
        }
        for (const [name, setting] of fields) {
          if (setting === undefined || factoryMethods.get(value)?.get(name) !== setting) {
            setSetting(current, name, copySetting(setting, copies, readField(current, name)), true);
          }
        }
      } else {
        const methods = factoryMethods.get(source);
        setSetting(target, key, copySetting(value, copies, current), !!methods && methods.get(key) !== value);
      }
    }
  };
};

// Keep injected service instances intact.
const isSettingContainer = (value: object): boolean => {
  const prototype = Object.getPrototypeOf(value);
  return !prototype || prototype === Object.prototype || Array.isArray(value) || isCollection(value);
};

// A custom reset can delete optional settings that the factory initializes.
const removeMissingSettings = (copy: object, fields: ReadonlyMap<string, unknown> | ReadonlySet<string>) => {
  for (const key of Object.keys(copy)) {
    if (!fields.has(key) && Object.getOwnPropertyDescriptor(copy, key)!.configurable) {
      delete (copy as Record<string, unknown>)[key];
    }
  }
};

const localCollection = (value: Collection, local: unknown) => {
  if (value instanceof Map) {
    return local instanceof Map && isCollection(local) ? local : new Map<unknown, unknown>();
  }
  return local instanceof Set && isCollection(local) ? local : new Set<unknown>();
};

// A custom spy can close over private keys. Reuse those from the local factory.
// Keys added after injection keep their identity.
const copyCollection = (value: Collection, copies: Map<unknown, unknown>, local: unknown) => {
  const target = localCollection(value, local);
  const records = new Map<unknown, unknown>(entriesOf(target));
  const initial = factoryEntries.get(value);
  const localEntries = factoryEntries.get(target);
  const localKeys = new Map<unknown, unknown>();
  if (initial && localEntries) {
    const keys = localEntries.keys();
    for (const key of initial.keys()) {
      localKeys.set(key, keys.next().value);
    }
  }
  const prototype = target instanceof Map ? Map.prototype : Set.prototype;
  prototype.clear.call(target);
  copies.set(value, target);
  for (const [key, item] of entriesOf(value)) {
    const localKey =
      (isReference(key) || typeof key === 'symbol') && !records.has(key) ? localKeys.get(key) : undefined;
    const mapped =
      factoryMethods.has(key) && isSettingContainer(key)
        ? copySetting(key, copies, localKey)
        : (localKey ?? copies.get(key) ?? key);
    if (target instanceof Map) {
      const current = records.get(mapped);
      const keep = item !== undefined && initial?.get(key) === item && typeof current === typeof item;
      Map.prototype.set.call(target, mapped, keep ? current : copySetting(item, copies, current));
    } else {
      Set.prototype.add.call(target, mapped);
    }
  }
  if (initial && !localEntries) {
    const mapped = new Map<unknown, unknown>();
    for (const [key, method] of initial) {
      mapped.set(isReference(key) ? (copies.get(key) ?? key) : key, method);
    }
    factoryEntries.set(target, mapped);
  }
  return target;
};

// A late callback may edit a nested result in place. Copy records and arrays
// without evaluating getters or duplicating references to the same setting.
const copySetting = (value: unknown, copies: Map<unknown, unknown>, local?: unknown): unknown => {
  const previous = copies.get(value);
  if (previous) {
    return previous;
  }
  if (!value || typeof value !== 'object' || !isSettingContainer(value)) {
    return value;
  }
  if (isCollection(value)) {
    return copyCollection(value, copies, local);
  }
  // Factory methods close over the original settings record. Update its local counterpart in place.
  const methods = factoryMethods.get(value);
  const reuse = !!methods && isReference(local) && factoryMethods.has(local);
  const copy: object = reuse ? local : Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
  copies.set(value, copy);
  if (methods && !reuse) {
    factoryMethods.set(copy, methods);
  }
  if (reuse) {
    removeMissingSettings(copy, new Set(Object.keys(value)));
  }
  for (const key of ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    // Accessors can close over private state that belongs to the local factory.
    if (reuse && !('value' in descriptor)) {
      continue;
    }
    if ('value' in descriptor) {
      if (reuse && descriptor.value !== undefined && methods.get(key) === descriptor.value) {
        continue;
      }
      descriptor.value = copySetting(descriptor.value, copies, readField(copy, key));
    }
    if (reuse) {
      setSetting(copy, key, descriptor.value, true);
    } else {
      Object.defineProperty(copy, key, descriptor);
    }
  }
  return copy;
};

export const setSetting = (target: object, key: string | symbol, value: unknown, custom: boolean) => {
  if (!custom && (isReference(value) || typeof value === 'symbol')) {
    return;
  }
  if (Object.getOwnPropertyDescriptor(target, key)?.writable) {
    Object.defineProperty(target, key, { value });
  } else if (custom && !(key in target) && Object.isExtensible(target)) {
    // A custom factory can leave an optional setting absent until the first assignment.
    coreDefineProperty(target, key, value, true);
  }
};

// Compare Jasmine's default strategy and custom spy settings without reading user getters.
const captureSettings = (value: object, nested: boolean, strategies?: Set<object>) => {
  const state = new Map<object, Map<string, unknown>>();
  const capture = (object: object) => {
    const fields = new Map<string, unknown>();
    state.set(object, fields);
    if (nested && isCollection(object)) {
      for (const [, item] of entriesOf(object)) {
        if (item && typeof item === 'object' && !state.has(item) && isSettingContainer(item)) {
          capture(item);
        }
      }
    }
    for (const key of Object.keys(object)) {
      const field = readField(object, key);
      fields.set(key, field);
      // Only a custom spy needs to track in-place edits inside the copied settings.
      if (
        field &&
        typeof field === 'object' &&
        !state.has(field) &&
        (object === value || (nested && isSettingContainer(field)))
      ) {
        capture(field);
      }
    }
  };
  capture(value);
  for (const strategy of strategies ?? []) {
    capture(strategy);
  }
  return state;
};

export const settingsChanged = (value: object, strategies?: Set<object>) => {
  // Jasmine 2 spies lack withArgs and can also have registered factory methods.
  const nested = customSettings(value);
  const state = captureSettings(value, nested, strategies);
  const collections = new Map<Collection, Array<[unknown, unknown]>>();
  if (nested) {
    for (const object of state.keys()) {
      if (isCollection(object)) {
        collections.set(object, [...entriesOf(object)]);
      }
    }
  }
  return () => {
    for (const [object, entries] of collections) {
      let index = 0;
      for (const [key, item] of entriesOf(object)) {
        const previous = entries[index++];
        if (!previous || !Object.is(key, previous[0]) || !Object.is(item, previous[1])) {
          return true;
        }
      }
      if (index !== entries.length) {
        return true;
      }
    }
    for (const [object, fields] of state) {
      if (Object.keys(object).length !== fields.size) {
        return true;
      }
      for (const [key, previous] of fields) {
        if (!Object.is(previous, readField(object, key))) {
          return true;
        }
      }
    }
    return false;
  };
};
