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
      } else if (typeof key === 'symbol') {
        // Keep the original key order even if the test later deletes a field.
        methods.set(key, undefined);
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

// A custom spy can store settings under symbols or non-enumerable keys.
// The function's own metadata belongs to the local factory.
const functionFields = new Set<string | symbol>(['length', 'name', 'arguments', 'caller', 'prototype']);
const settingKeys = (value: object, custom = true) => {
  if (!custom) {
    return Object.keys(value);
  }
  if (typeof value !== 'function') {
    return ownKeys(value);
  }
  const keys: Array<string | symbol> = [];
  for (const key of ownKeys(value)) {
    if (key !== '__ngMocks' && (!functionFields.has(key) || Object.prototype.propertyIsEnumerable.call(value, key))) {
      keys.push(key);
    }
  }
  return keys;
};

export const snapshotSettings = (source: object) => {
  // Custom factories can close over their own settings object. Keep that
  // object local and transfer writable settings without invoking getters.
  const customSpy = customSettings(source);
  const settings = captureSettings(source, customSpy);
  const keys = externalKeys(settings);
  // Keep the original links between records. Store mutable defaults separately.
  const snapshot = new Map(keys);
  for (const [owner, fields] of settings) {
    for (const field of fields.values()) {
      const setting = field.value;
      if (owner !== source || setting instanceof Map || setting instanceof Set) {
        copySetting(setting, snapshot);
      }
    }
  }
  return (target: object) => {
    const copies = new Map(keys);
    const defaults = settings.get(source)!;
    linkSettings(source, target, settings, copies);
    const names = localSettings(source, target, defaults.keys(), copies);
    // Connect the remaining keys before replaying any collection.
    const nested = new Map<object, ReturnType<typeof localSettings>>();
    for (const [name, key] of names) {
      const { value } = defaults.get(key)!;
      const current = readField(target, name);
      if (
        value &&
        typeof value === 'object' &&
        factoryMethods.has(value) &&
        !isCollection(value) &&
        isReference(current)
      ) {
        copies.set(snapshot.get(value) ?? value, current);
        nested.set(value, localSettings(value, current, settings.get(value)!.keys(), copies));
      }
    }
    for (const [name, key] of names) {
      const { value, enumerable } = defaults.get(key)!;
      const current = readField(target, name);
      if (
        value &&
        typeof value === 'object' &&
        current &&
        typeof current === 'object' &&
        !isCollection(value) &&
        !keys.has(value)
      ) {
        // Keep the local record for closures and replay its visibility on the spy.
        setSetting(target, name, current, customSpy, enumerable);
        const fields = settings.get(value)!;
        const nestedNames = nested.get(value) ?? localSettings(value, current, fields.keys(), copies);
        for (const [local, field] of nestedNames) {
          const setting = fields.get(field)!;
          if (setting.value === undefined || factoryMethods.get(value)?.get(field) !== setting.value) {
            const stored = snapshot.get(setting.value) ?? setting.value;
            setSetting(
              current,
              local,
              copySetting(stored, copies, readField(current, local)),
              true,
              setting.enumerable,
            );
          }
        }
      } else {
        const methods = factoryMethods.get(source);
        const custom = !!methods && (value === undefined || methods.get(key) !== value);
        setSetting(target, name, copySetting(snapshot.get(value) ?? value, copies, current), custom, enumerable);
      }
    }
  };
};

// Keep injected service instances intact.
const isSettingContainer = (value: object): boolean => {
  const prototype = Object.getPrototypeOf(value);
  return !prototype || prototype === Object.prototype || Array.isArray(value) || isCollection(value);
};

const isPrivateSymbol = (key: unknown): key is symbol => typeof key === 'symbol' && Symbol.keyFor(key) === undefined;

const linkNamedFields = (source: object, copy: object, copies: Map<unknown, unknown>) => {
  const methods = factoryMethods.get(source);
  const local = factoryMethods.get(copy);
  if (methods && local && methods !== local) {
    for (const [name, value] of methods) {
      if (value !== undefined && (typeof name === 'string' || local.has(name))) {
        copies.set(value, readField(copy, name));
      }
    }
  }
};

// A key on the spy or an earlier sibling can be named deep in another record.
// Follow the captured fields once per owner, including cyclic settings.
const linkSettings = (
  source: object,
  target: object,
  settings: ReturnType<typeof captureSettings>,
  copies: Map<unknown, unknown>,
) => {
  const records = new Map<object, object>([[source, target]]);
  const link = (value: unknown, local: unknown) => {
    if (isReference(value) && isReference(local) && settings.has(value) && !records.has(value)) {
      records.set(value, local);
    }
  };
  for (const [owner, current] of records) {
    linkNamedFields(owner, current, copies);
    // A map value or a set member can hold the private key for another collection.
    const entries = factoryEntries.get(owner);
    const localEntries = factoryEntries.get(current);
    if (entries && localEntries && isCollection(owner)) {
      const keys = remainingKeys(entries, localEntries, copies);
      for (const [name, value] of entriesOf(owner)) {
        const key = copies.get(name) ?? keys.get(name) ?? name;
        const local = current instanceof Map ? Map.prototype.get.call(current, key) : key;
        // A Set repeats the key as its value. Match it only after visiting all named fields.
        if (name !== value && isPrivateSymbol(value) && entries.get(name) === value && isPrivateSymbol(local)) {
          copies.set(value, local);
        }
        link(value, local);
      }
    }
    const keys = remainingKeys(factoryMethods.get(owner), factoryMethods.get(current), copies);
    for (const [name, { value }] of settings.get(owner)!) {
      if (isReference(value)) {
        link(value, readField(current, localName(name, copies, keys)));
      }
    }
  }
  // Match unnamed keys only after every named key has its local counterpart.
  // A collection can supply the key for an earlier record or a different collection.
  for (const [owner, current] of records) {
    for (const registry of [factoryMethods, factoryEntries]) {
      for (const [key, local] of remainingKeys(registry.get(owner), registry.get(current), copies)) {
        if (typeof key === 'symbol') {
          copies.set(key, local);
        }
      }
    }
  }
};

// Match only unnamed factory keys in creation order. Shared and named keys
// already identify their counterparts even when the insertion order changes.
const remainingKeys = (
  initial: ReadonlyMap<unknown, unknown> | undefined,
  local: ReadonlyMap<unknown, unknown> | undefined,
  copies: Map<unknown, unknown>,
) => {
  const pairs = new Map<unknown, unknown>();
  if (initial && local && initial !== local) {
    const used = new Set(copies.values());
    const keys: unknown[] = [];
    for (const key of local.keys()) {
      if (!initial.has(key) && !used.has(key) && (isReference(key) || isPrivateSymbol(key))) {
        keys.push(key);
      }
    }
    let index = 0;
    for (const key of initial.keys()) {
      const known = copies.get(key);
      if (!local.has(key) && (known === undefined || known === key) && (isReference(key) || isPrivateSymbol(key))) {
        pairs.set(key, keys[index++]);
      }
    }
  }
  return pairs;
};

const localName = (key: string | symbol, copies: Map<unknown, unknown>, local: Map<unknown, unknown>) => {
  const mapped = typeof key === 'symbol' && (copies.get(key) ?? local.get(key));
  return typeof mapped === 'symbol' ? mapped : key;
};

const localSettings = (
  source: object,
  copy: object,
  keys: Iterable<string | symbol>,
  copies: Map<unknown, unknown>,
) => {
  const fields = new Map<string | symbol, string | symbol>();
  const methods = factoryMethods.get(source);
  const local = remainingKeys(methods, factoryMethods.get(copy), copies);
  for (const key of keys) {
    const name = localName(key, copies, local);
    fields.set(name, key);
    if (name !== key) {
      copies.set(key, name);
      const method = methods?.get(key);
      if (method !== undefined) {
        copies.set(method, readField(copy, name));
      }
    }
  }
  if (factoryMethods.has(copy)) {
    // A custom reset can delete optional settings that the factory initializes.
    for (const key of settingKeys(copy)) {
      if (!fields.has(key) && Object.getOwnPropertyDescriptor(copy, key)?.configurable) {
        delete (copy as Record<string | symbol, unknown>)[key];
      }
    }
  }
  return fields;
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
  const localKeys = remainingKeys(initial, localEntries, copies);
  const prototype = target instanceof Map ? Map.prototype : Set.prototype;
  prototype.clear.call(target);
  copies.set(value, target);
  for (const [key, item] of entriesOf(value)) {
    // A named factory field identifies the key even when the map order changes.
    const known = copies.get(key);
    const localKey = known === undefined || known === key ? localKeys.get(key) : known;
    const mapped =
      factoryMethods.has(key) && isSettingContainer(key) ? copySetting(key, copies, localKey) : (localKey ?? key);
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
  linkNamedFields(value, copy, copies);
  for (const [name, key] of localSettings(value, copy, ownKeys(value), copies)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    // Accessors can close over private state that belongs to the local factory.
    if (!descriptor || (reuse && !('value' in descriptor))) {
      continue;
    }
    if ('value' in descriptor) {
      if (reuse && descriptor.value !== undefined && methods.get(key) === descriptor.value) {
        continue;
      }
      descriptor.value = copySetting(descriptor.value, copies, readField(copy, name));
    }
    if (reuse) {
      setSetting(copy, name, descriptor.value, true, descriptor.enumerable);
    } else {
      Object.defineProperty(copy, name, descriptor);
    }
  }
  return copy;
};

export const setSetting = (
  target: object,
  key: string | symbol,
  value: unknown,
  custom: boolean,
  enumerable = true,
) => {
  if (!custom && (isReference(value) || typeof value === 'symbol')) {
    return;
  }
  const field = Object.getOwnPropertyDescriptor(target, key);
  if (field?.writable) {
    Object.defineProperty(target, key, custom && field.configurable ? { value, enumerable } : { value });
  } else if (custom && !(key in target) && Object.isExtensible(target)) {
    // A custom factory can leave an optional setting absent until the first assignment.
    coreDefineProperty(target, key, value, enumerable);
  }
};

// Compare Jasmine's default strategy and custom spy settings without reading user getters.
const captureSettings = (value: object, nested: boolean, strategies?: Set<object>) => {
  type Field = { value: unknown; enumerable?: boolean };
  const state = new Map<object, Map<string | symbol, Field>>();
  const capture = (object: object) => {
    const fields = new Map<string | symbol, Field>();
    state.set(object, fields);
    if (nested && isCollection(object)) {
      for (const [, item] of entriesOf(object)) {
        if (item && typeof item === 'object' && !state.has(item) && isSettingContainer(item)) {
          capture(item);
        }
      }
    }
    for (const key of settingKeys(object, nested)) {
      const descriptor = Object.getOwnPropertyDescriptor(object, key);
      const field = descriptor?.value;
      fields.set(key, { value: field, enumerable: descriptor?.enumerable });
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
      const keys = settingKeys(object, nested);
      if (keys.length !== fields.size) {
        return true;
      }
      for (const key of keys) {
        const before = fields.get(key);
        const current = Object.getOwnPropertyDescriptor(object, key);
        if (!before || before.enumerable !== current?.enumerable || !Object.is(before.value, current?.value)) {
          return true;
        }
      }
    }
    return false;
  };
};
