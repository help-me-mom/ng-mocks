import { ownKeys } from '../common/core.helpers';
import { getGlobalState } from '../common/ng-mocks-universe';

import { copyStub, isStub } from './helper.mock';
import { getGeneratedAccessor } from './helper.mock-accessor';
import { spyChanged } from './helper.spy-changed';

// An emitter can be an explicit replacement for another output on the same mock.
const generatedBindings = getGlobalState('mock:bindings', () => new WeakMap<object, Map<string | symbol, unknown>>());

export const rememberBinding = (instance: object, key: string, value: unknown): void => {
  const bindings = generatedBindings.get(instance) || new Map();
  bindings.set(key, value);
  generatedBindings.set(instance, bindings);
};

const getKeys = (instance: object) => {
  const keys: Array<string | symbol> = [];
  for (const key of Object.getOwnPropertyNames(instance)) {
    if (!key.startsWith('__') && !key.startsWith('ngMocksRender_')) {
      keys.push(key);
    }
  }
  keys.push(...Object.getOwnPropertySymbols(instance));
  return keys;
};

// Generated accessors store their current value separately. Never read a user getter.
const getValue = (descriptor: PropertyDescriptor): unknown =>
  'value' in descriptor ? descriptor.value : getGeneratedAccessor(descriptor.get)?.value;

type Member = PropertyDescriptor & {
  initialized: boolean;
  changed?: () => boolean;
  getterChanged?: () => boolean;
  setterChanged?: () => boolean;
};

type Members = Map<string | symbol, Member>;
const initializing = getGlobalState('mock:initialMembers', () => new WeakMap<object, Members>());

const matchesGet = (descriptor: PropertyDescriptor, previous: Member) =>
  previous.get === descriptor.get &&
  !previous.getterChanged?.() &&
  Object.is(previous.value, getValue(descriptor)) &&
  !previous.changed?.();

const matchesSet = (descriptor: PropertyDescriptor, previous: Member) =>
  previous.set === descriptor.set && !previous.setterChanged?.();

const matches = (descriptor: PropertyDescriptor, previous?: Member) =>
  previous && matchesGet(descriptor, previous) && matchesSet(descriptor, previous);

const captureMember = (descriptor: PropertyDescriptor, initialized = false): Member => {
  const value = getValue(descriptor);
  return {
    get: descriptor.get,
    set: descriptor.set,
    value,
    initialized,
    changed: spyChanged(value),
    getterChanged: spyChanged(descriptor.get),
    setterChanged: spyChanged(descriptor.set),
  };
};

const captureMembers = (instance: object, before?: Members): Members => {
  const members: Members = new Map();
  for (const key of getKeys(instance)) {
    const descriptor = Object.getOwnPropertyDescriptor(instance, key)!;
    members.set(key, captureMember(descriptor, !!before && !matches(descriptor, before.get(key))));
  }
  return members;
};

export const snapshotMembers = (instance: object): void => {
  initializing.set(instance, captureMembers(instance));
};

// Provider fields take precedence over defaults. Compare them only with later customizations.
export const snapshotPartial = (instance: object, partial: object): void => {
  const before = initializing.get(instance)!;
  for (const key of getKeys(instance)) {
    if (Object.prototype.hasOwnProperty.call(partial, key)) {
      before.set(key, captureMember(Object.getOwnPropertyDescriptor(instance, key)!));
    }
  }
};

const takeMembers = (instance: object) => {
  const before = initializing.get(instance);
  initializing.delete(instance);
  return before;
};

// A manually constructed declaration can be edited before registration and
// reused as a value provider after TestBed resets.
const constructed = getGlobalState('mock:constructed', () => new WeakMap<object, Members>());
export const rememberConstructed = (instance: object) => {
  constructed.set(instance, captureMembers(instance, initializing.get(instance)));
};

export const snapshotSeed = (instance: object) => {
  const before = takeMembers(instance);
  // A supplied MockService has no declaration constructor or provider callbacks.
  // Its existing members are explicit, including previously configured spies.
  if (!before && !Object.prototype.hasOwnProperty.call(instance, '__ngMocksCtor')) {
    return undefined;
  }
  return constructed.get(instance) ?? captureMembers(instance, before);
};

const replayMember = (
  target: object,
  key: string | symbol,
  descriptor: PropertyDescriptor,
  initial: Member | undefined,
  before: Members | undefined,
  editsOnly = false,
) => {
  const local = Object.getOwnPropertyDescriptor(target, key);
  if (!editsOnly && !initial?.initialized && (!local || !before || matches(local, before.get(key)))) {
    return true;
  }
  if (matches(descriptor, initial)) {
    return false;
  }
  // Replacing one accessor on the injected instance leaves the other local.
  if (local && !('value' in descriptor)) {
    if (initial ? matchesGet(descriptor, initial) : !descriptor.get) {
      descriptor.get = local.get;
    }
    if (initial ? matchesSet(descriptor, initial) : !descriptor.set) {
      descriptor.set = local.set;
    }
  }
  return true;
};

const fields = ['value', 'get', 'set'] as const;

// Inspect generated backing values without calling getters. A callback can
// copy a spy to another member, including either half of an accessor.
export const visitProviderSpies = (instance: object, visit: (spy: object, key: string | symbol) => unknown) => {
  for (const key of ownKeys(instance)) {
    const descriptor = Object.getOwnPropertyDescriptor(instance, key)!;
    const getter = getGeneratedAccessor(descriptor.get);
    if (getter && isStub(getter.value)) {
      getter.value = visit(getter.value, key);
    }
    let updated = false;
    for (const field of fields) {
      const current = descriptor[field];
      if (!isStub(current) || getGeneratedAccessor(current)) {
        continue;
      }
      const value = visit(current, key);
      if (current !== value) {
        Object.assign(descriptor, { [field]: value });
        updated = true;
      }
    }
    if (updated) {
      copyStub(instance, instance, key, descriptor);
    }
  }
};

// A late callback reads the current provider methods, including explicit replacements.
export const replayPartialEdits = (seed: object, target: object, partial: object, initial?: Members) => {
  for (const key of getKeys(partial)) {
    const descriptor = Object.getOwnPropertyDescriptor(seed, key);
    if (descriptor && initial && replayMember(target, key, descriptor, initial.get(key), undefined, true)) {
      copyStub(seed, target, key, descriptor);
    }
  }
};

export default (seed: object | undefined, target: object | undefined, original?: Members): void => {
  if (!seed || !target || seed === target) {
    return;
  }

  // Copy configurable own descriptors so spies, getters, and ad-hoc stubs keep their identity when
  // Angular later creates a different local declaration instance.
  const before = takeMembers(target);
  const bindings = generatedBindings.get(seed);
  const aliases = new Map<object, object>();
  for (const key of getKeys(seed)) {
    const descriptor = Object.getOwnPropertyDescriptor(seed, key);
    if (!descriptor || !descriptor.configurable || (descriptor.value && bindings?.get(key) === descriptor.value)) {
      continue;
    }
    if (original && !replayMember(target, key, descriptor, original.get(key), before)) {
      continue;
    }

    // A callback can return the generated method under another name.
    const local = before?.get(key)?.value;
    if (
      isStub(local) &&
      local !== original?.get(key)?.value &&
      local !== descriptor.value &&
      typeof descriptor.value === 'function'
    ) {
      aliases.set(local, descriptor.value);
    }
    copyStub(seed, target, key, descriptor, true);
  }
  if (aliases.size > 0) {
    visitProviderSpies(target, spy => aliases.get(spy) ?? spy);
  }
};
