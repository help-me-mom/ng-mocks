import { ownKeys } from '../common/core.helpers';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';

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
type Snapshot = { members: Members; overloads: unknown[] };
const initializing = getGlobalState('mock:initialMembers', () => new WeakMap<object, Snapshot>());

const matchesGet = (descriptor: PropertyDescriptor, previous: Member) => {
  // Replacing a data property with a setter discards the value without editing a getter.
  if (!descriptor.get && !('value' in descriptor)) {
    return !previous.get;
  }
  return (
    previous.get === descriptor.get &&
    !previous.getterChanged?.() &&
    Object.is(previous.value, getValue(descriptor)) &&
    !previous.changed?.()
  );
};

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

export const snapshotMembers = (instance: object, source: unknown): void => {
  // Both generated classes and factory providers can have callbacks before injection.
  const overloads = [...(ngMocksUniverse.configInstance.get(source)?.overloads || [])];
  initializing.set(instance, { members: captureMembers(instance), overloads });
};

// Provider fields take precedence over defaults. Compare them only with later customizations.
export const snapshotPartial = (instance: object, partial: object): boolean => {
  const before = initializing.get(instance)?.members;
  if (!before) {
    return false;
  }
  for (const key of getKeys(instance)) {
    if (Object.prototype.hasOwnProperty.call(partial, key)) {
      before.set(key, captureMember(Object.getOwnPropertyDescriptor(instance, key)!));
    }
  }
  return true;
};

const takeMembers = (instance: object) => {
  const before = initializing.get(instance)?.members;
  initializing.delete(instance);
  return before;
};

// Both rendered declarations and module providers can be edited before direct
// injection or reused as value providers after TestBed resets.
const constructed = getGlobalState('mock:constructed', () => new WeakMap<object, Snapshot>());
export const rememberConstructed = (instance: object) => {
  const before = initializing.get(instance);
  constructed.set(instance, {
    members: captureMembers(instance, before?.members),
    overloads: before?.overloads ?? [],
  });
};

export const snapshotSeed = (instance: object) => {
  initializing.delete(instance);
  // A standalone MockService has no initializer. Its existing members are explicit.
  return constructed.get(instance);
};

// A replay can create fresh accessors and redirect aliases. Use their final
// identities on reuse, but keep the earlier baseline for each explicit edit.
const rememberReplay = (seed: object, target: object, keys: Set<string | symbol>, original?: Members) => {
  const members = constructed.get(target)?.members;
  if (!members) {
    return;
  }
  for (const key of keys) {
    // A member added only on the seed remains an explicit edit on reuse.
    const local = members.get(key);
    if (!local) {
      continue;
    }
    const initial: Member = original?.get(key) ?? { initialized: false };
    const source = Object.getOwnPropertyDescriptor(seed, key);
    const current = captureMember(Object.getOwnPropertyDescriptor(target, key)!, local.initialized);
    const read = source && !matchesGet(source, initial) ? initial : current;
    const write = source && !matchesSet(source, initial) ? initial : current;
    members.set(key, { ...read, initialized: local.initialized, set: write.set, setterChanged: write.setterChanged });
  }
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
  if (!('value' in descriptor)) {
    if (initial ? matchesGet(descriptor, initial) : !descriptor.get) {
      descriptor.get = local?.get;
    }
    if (initial ? matchesSet(descriptor, initial) : !descriptor.set) {
      descriptor.set = local?.set;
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
export const replayPartialEdits = (
  seed: object,
  target: object,
  initial: Members,
  replacements: Map<object, object>,
) => {
  const edits = new Map<object, 'edited' | 'original'>();
  const initialized = new Map<object, object>();
  const aliases = new Map<object, object>();
  const baseline = initializing.get(target)!.members;
  for (const key of getKeys(seed)) {
    const descriptor = Object.getOwnPropertyDescriptor(seed, key)!;
    // replayMember can keep a local accessor. Only isolate spies from the seed.
    const { get, set } = descriptor;
    if (descriptor.configurable && replayMember(target, key, descriptor, initial.get(key), undefined, true)) {
      for (const member of [get, set, descriptor.value, getGeneratedAccessor(get)?.value]) {
        if (isStub(member) && !edits.has(member)) {
          edits.set(member, 'edited');
        }
      }
      copyStub(seed, target, key, descriptor);
    } else if (descriptor.configurable) {
      // Earlier callbacks own the child's initialized methods and accessor functions.
      const local = Object.getOwnPropertyDescriptor(target, key);
      if (!local || initial.get(key)!.initialized || !matches(local, baseline.get(key))) {
        for (const field of fields) {
          const member = field === 'value' ? getValue(descriptor) : descriptor[field];
          const value = local && (field === 'value' ? getValue(local) : local[field]);
          if (isStub(member) && isStub(value)) {
            initialized.set(member, value);
          }
        }
      } else if (isStub(descriptor.value) && isStub(local.value) && !replacements.has(descriptor.value)) {
        // A late callback can call an untouched method. Forward those calls to
        // the injected spy until the callback configures a local implementation.
        edits.set(descriptor.value, 'original');
        aliases.set(local.value, descriptor.value);
        baseline.set(key, initial.get(key)!);
      }
    }
  }
  // An earlier callback can copy a generated method to another field. Both
  // names must use the same isolated copy during the late callback.
  if (aliases.size > 0) {
    visitProviderSpies(target, spy => aliases.get(spy) ?? spy);
  }
  for (const [member, value] of initialized) {
    if (!aliases.has(value)) {
      replacements.set(member, value);
    }
  }
  return edits;
};

export default (seed: object | undefined, target: object | undefined, original?: Members): void => {
  if (!seed || !target || seed === target) {
    return;
  }

  // Copy configurable own descriptors so spies, getters, and ad-hoc stubs keep their identity when
  // Angular later creates a different local declaration instance.
  const before = takeMembers(target);
  const replayed = new Set<string | symbol>();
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

    // Redirect copies of the original method. Replacing one alias leaves the other independent.
    const local = before?.get(key)?.value;
    if (
      isStub(local) &&
      descriptor.value === original?.get(key)?.value &&
      local !== descriptor.value &&
      typeof descriptor.value === 'function'
    ) {
      aliases.set(local, descriptor.value);
    }
    copyStub(seed, target, key, descriptor, true);
    // Supplied values without a construction snapshot are also explicit on the next render.
    replayed.add(key);
  }
  if (aliases.size > 0) {
    visitProviderSpies(target, (spy, key) => {
      const replacement = aliases.get(spy);
      if (replacement) {
        replayed.add(key);
      }
      return replacement ?? spy;
    });
  }
  rememberReplay(seed, target, replayed, original);
};
