import { ownKeys } from '../common/core.helpers';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';

import isObjectPrototype from './check.is-object-prototype';
import { copyStub, isStub } from './helper.mock';
import { getGeneratedAccessor } from './helper.mock-accessor';
import { spyChanged } from './helper.spy-changed';
import { isMockedMember } from './spy-cache';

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
  nested?: Members;
};

type Members = Map<string | symbol, Member>;
type Snapshot = { members: Members; overloads: unknown[]; provider?: object };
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

const isNestedApi = (instance: object, value: unknown): value is object =>
  !!value && typeof value === 'object' && value !== instance && !Array.isArray(value) && !ArrayBuffer.isView(value);

const captureMembers = (instance: object, before?: Members): Members => {
  const members: Members = new Map();
  for (const key of getKeys(instance)) {
    const descriptor = Object.getOwnPropertyDescriptor(instance, key)!;
    const member = captureMember(descriptor, !!before && !matches(descriptor, before.get(key)));
    const value = member.value;
    if (member.initialized && isNestedApi(instance, value)) {
      // Capture one level of an initialized API. Without a baseline there is no further descent.
      member.nested = captureMembers(value);
    }
    members.set(key, member);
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
  const before = initializing.get(instance);
  if (!before) {
    return false;
  }
  // Restore aliases of isolated provider spies even when no late callback needs replay.
  before.provider = partial;
  for (const key of getKeys(instance)) {
    if (Object.prototype.hasOwnProperty.call(partial, key)) {
      before.members.set(key, captureMember(Object.getOwnPropertyDescriptor(instance, key)!));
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

type Edits = Map<object, 'edited' | 'original'>;

const replayEdit = (
  descriptor: PropertyDescriptor,
  initial: Member | undefined,
  local: PropertyDescriptor | undefined,
  edits?: Edits,
) => {
  if (matches(descriptor, initial)) {
    return false;
  }
  // Only isolate spies from the seed. The other accessor can belong to the child.
  if (edits) {
    for (const member of [descriptor.get, descriptor.set, getValue(descriptor)]) {
      if (isStub(member) && !edits.has(member)) {
        edits.set(member, 'edited');
      }
    }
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

const replayMember = (
  target: object,
  key: string | symbol,
  descriptor: PropertyDescriptor,
  initial: Member | undefined,
  before: Members | undefined,
) => {
  const local = Object.getOwnPropertyDescriptor(target, key);
  return (
    (!initial?.initialized && (!local || !before || matches(local, before.get(key)))) ||
    replayEdit(descriptor, initial, local)
  );
};

// Keep the API itself and all untouched members local to the child.
const replayNested = (target: object, key: string | symbol, initial: Member, edits?: Edits) => {
  if (!initial.nested) {
    return;
  }
  const local = Object.getOwnPropertyDescriptor(target, key);
  const api = local && getValue(local);
  if (!isNestedApi(target, api) || api === initial.value) {
    return;
  }
  // Spying on a prototype method adds an own method after injection.
  const prototype = Object.getPrototypeOf(initial.value);
  const record = !prototype || isObjectPrototype(prototype);
  for (const name of getKeys(initial.value)) {
    const descriptor = Object.getOwnPropertyDescriptor(initial.value, name)!;
    if (!descriptor.configurable) {
      continue;
    }
    // Data fields on class instances can be private state, such as a Subject's subscribers.
    if (
      !record &&
      'value' in descriptor &&
      typeof descriptor.value !== 'function' &&
      !isMockedMember(initial.value, name)
    ) {
      continue;
    }
    if (!replayEdit(descriptor, initial.nested.get(name), Object.getOwnPropertyDescriptor(api, name), edits)) {
      continue;
    }
    copyStub(initial.value, api, name, descriptor, !edits);
  }
};

const fields = ['value', 'get', 'set'] as const;

// Inspect generated backing values without calling getters. A callback can
// copy a spy to another member, including either half of an accessor.
const visitOwnSpies = (instance: object, visit: (spy: object, key: string | symbol) => unknown, members?: Members) => {
  for (const key of members?.keys() ?? ownKeys(instance)) {
    const descriptor = Object.getOwnPropertyDescriptor(instance, key)!;
    const getter = getGeneratedAccessor(descriptor.get);
    let redirected = false;
    if (getter && isStub(getter.value)) {
      const current = getter.value;
      getter.value = visit(current, key);
      redirected = current !== getter.value;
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
    if (members && (updated || redirected)) {
      members.set(key, captureMember(Object.getOwnPropertyDescriptor(instance, key)!));
    }
  }
};

export const visitProviderSpies = (instance: object, visit: (spy: object, key: string | symbol) => unknown) => {
  visitOwnSpies(instance, visit);
  const before = initializing.get(instance);
  if (!before?.provider) {
    return;
  }
  // A callback can create an API or replace one. Only visit local objects.
  for (const key of getKeys(instance)) {
    const api = getValue(Object.getOwnPropertyDescriptor(instance, key)!);
    if (!isNestedApi(instance, api) || api === before.members.get(key)?.value) {
      continue;
    }
    const source = Object.getOwnPropertyDescriptor(before.provider, key);
    if (!source || api !== getValue(source)) {
      visitOwnSpies(api, visit);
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
  const edits: Edits = new Map();
  const initialized = new Map<object, object>();
  const aliases = new Map<object, object>();
  const before = initializing.get(target)!;
  before.provider = seed;
  const baseline = before.members;
  for (const key of getKeys(seed)) {
    const descriptor = Object.getOwnPropertyDescriptor(seed, key)!;
    const local = Object.getOwnPropertyDescriptor(target, key);
    if (descriptor.configurable && replayEdit(descriptor, initial.get(key), local, edits)) {
      copyStub(seed, target, key, descriptor);
    } else if (descriptor.configurable) {
      replayNested(target, key, initial.get(key)!, edits);
      // Earlier callbacks own the child's initialized methods and accessor functions.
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
  const nested = new Map<string | symbol, Member>();
  const bindings = generatedBindings.get(seed);
  const aliases = new Map<object, object>();
  for (const key of getKeys(seed)) {
    const descriptor = Object.getOwnPropertyDescriptor(seed, key);
    if (!descriptor || !descriptor.configurable || (descriptor.value && bindings?.get(key) === descriptor.value)) {
      continue;
    }
    const initial = original?.get(key);
    if (original && !replayMember(target, key, descriptor, initial, before)) {
      // Only a member matching the original can skip replay.
      if (initial!.nested) {
        nested.set(key, initial!);
      }
      continue;
    }

    // Redirect copies of the original method. Replacing one alias leaves the other independent.
    const local = before?.get(key)?.value;
    if (
      isStub(local) &&
      descriptor.value === initial?.value &&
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
    visitOwnSpies(target, (spy, key) => {
      const replacement = aliases.get(spy);
      if (replacement) {
        replayed.add(key);
      }
      return replacement ?? spy;
    });
  }
  // Resolve aliases after collecting all methods. Keep the redirected identities
  // in the child's snapshot before applying explicit edits to its API.
  for (const [key, initial] of nested) {
    const local = constructed.get(target)?.members.get(key);
    if (aliases.size > 0 && local?.nested && local.value !== initial.value) {
      visitOwnSpies(local.value, spy => aliases.get(spy) ?? spy, local.nested);
    }
    replayNested(target, key, initial);
  }
  rememberReplay(seed, target, replayed, original);
};
