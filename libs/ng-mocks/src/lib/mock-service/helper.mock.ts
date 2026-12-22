import funcGetName, { getFunctionName } from '../common/func.get-name';
import { getGlobalState } from '../common/ng-mocks-universe';
import {
  createsBindingCycle,
  getAccessorOwner,
  getBindingTarget,
  getStubBinding,
  getStubGetter,
} from '../mock-render/func.binding';
import { getBindingOwner, replacements } from '../mock-render/func.binding-values';
import { resetInitialBinding } from '../mock-render/func.capture-initial-binding';
import {
  getScheduledPrototype,
  getStubSetter,
  observeStub,
} from '../mock-render/func.install-zoneless-input-scheduler';
import { resetOutputValue } from '../mock-render/func.output-binding';

import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import { getGeneratedAccessor } from './helper.mock-accessor';
import { getGeneratedSpyFactory } from './helper.mock-function';
import helperMockService from './helper.mock-service';
import { getSpyCache, registerSpyInstance } from './spy-cache';
import { MockedFunction } from './types';

const getMockName = (instance: object) => {
  const prototype: unknown = helperExtractPropertyDescriptor(instance, 'prototype')?.value;
  return typeof prototype === 'function' ? (getFunctionName(prototype) ?? 'arrowFunction') : funcGetName(instance);
};

const getSuppliedAccessors = (source: object, key: string | symbol) =>
  replacements.get(getAccessorOwner(source, key))?.get(key);

export const defineMember = (
  instance: object,
  key: string | symbol,
  def: PropertyDescriptor | undefined,
  value: unknown,
  accessType?: 'get' | 'set',
): PropertyDescriptor => {
  const parent = accessType && getScheduledPrototype(key, def);
  const original = parent ? helperExtractPropertyDescriptor(parent, key) : def;
  const member: PropertyDescriptor = {
    ...(accessType ? { get: original?.get, set: original?.set, [accessType]: value } : { writable: true, value }),
    configurable: true,
    enumerable: true,
  };
  // An inherited counterpart becomes an own accessor. Its prototype can change independently.
  const other = accessType === 'get' ? 'set' : 'get';
  const retained = member[other];
  const supplied =
    retained &&
    (parent || !Object.prototype.hasOwnProperty.call(instance, key)) &&
    getSuppliedAccessors(parent ?? instance, key);
  // Sealing a writable method locks its flags, but the value can still change.
  const sealed =
    !accessType && def?.configurable === false && def.writable && Object.prototype.hasOwnProperty.call(instance, key);
  Object.defineProperty(instance, key, sealed ? { value } : member);
  // Renamed getters and scheduled setters can wrap the accessor supplied by the caller.
  if (supplied && getStubValue(supplied, other) === getStubValue(member, other)) {
    recordStub(instance, key, { [other]: supplied[other] }, false);
  }
  return member;
};

export const getStubValue = (def: PropertyDescriptor | undefined, field: 'get' | 'set' | 'value') =>
  field === 'set' ? getStubSetter(def?.set) : field === 'get' ? getStubGetter(def) : def?.value;

const isSuppliedScheduler = (source: object, key: string | symbol, set: PropertyDescriptor['set']): boolean =>
  set !== getStubSetter(set) && getSuppliedAccessors(source, key)?.set === set;

// Copy a generated pair and its current value without sharing future writes.
export const isolateAccessors = (source: object, key: string | symbol, def: PropertyDescriptor): void => {
  // A copied proxy still writes to the original parameter. A sealed parameter needs the proxy's notification.
  const original = getStubSetter(def.set);
  if (def.set !== original && !getBindingTarget(def, 'set') && !isSuppliedScheduler(source, key, def.set)) {
    def.set = original;
  }
  const getter = getGeneratedAccessor(def.get);
  const setter = getGeneratedAccessor(original);
  if (!getter && !setter) {
    return;
  }
  // Either object can gain the missing accessor later.
  const accessors = {};
  if (getter) {
    def.get = helperMockService.mock(accessors, key, 'get');
    getGeneratedAccessor(def.get)!.value = getter.value;
  }
  if (setter) {
    def.set = helperMockService.mock(accessors, key, 'set');
  }
};

const createMock = <T>(
  instance: object,
  name: string | symbol,
  def?: PropertyDescriptor,
  accessType?: 'get' | 'set',
  mockName?: string,
  binding?: ReturnType<typeof getStubBinding>,
): T => {
  const detectedMockName = `${mockName ?? getMockName(instance)}.${String(name)}${accessType ?? ''}`;
  const mock: any = helperMockService.mockFunction(detectedMockName, !!accessType);
  if (!accessType) {
    getSpyCache()?.customizing?.set(mock, { owner: instance, key: name });
  }

  if (binding) {
    binding.set(mock);
    return mock;
  }

  const mockDef = defineMember(instance, name, def, mock, accessType);
  const getter = getGeneratedAccessor(mockDef.get);
  const setter = getGeneratedAccessor(getStubSetter(mockDef.set));
  if (getter && setter) {
    setter.target = getter;
  }

  // Replacing only the setter keeps the getter subscribed to its original source.
  if (accessType !== 'set') {
    resetInitialBinding(instance, name);
  }
  observeStub(instance, name, accessType === 'set' ? { set: mock } : mockDef);

  return mock;
};

// A replayed or explicitly supplied accessor can gain its counterpart on either object.
const sharedAccessors = getGlobalState('stub:accessors', () => new WeakMap<object, true>());

const recordStub = (
  instance: object,
  key: string | symbol,
  descriptor: PropertyDescriptor,
  shared: boolean,
  owner = instance,
): void => {
  const accessor = descriptor.get ?? getStubSetter(descriptor.set);
  if (!accessor && typeof descriptor.value !== 'function') {
    registerSpyInstance(instance, 'stub', key);
    return;
  }
  registerSpyInstance(instance, 'stub');
  if (shared && accessor && getGeneratedAccessor(accessor)) {
    sharedAccessors.set(accessor, true);
  }
  const members = replacements.get(owner) ?? new Map();
  members.set(key, { ...members.get(key), ...descriptor });
  replacements.set(owner, members);
};

export const rememberStub = (
  instance: object,
  key: string | symbol,
  descriptor: PropertyDescriptor,
  shared: boolean,
): void => {
  // Only a new value or getter replaces the source of a previous output payload.
  if ('value' in descriptor || 'get' in descriptor) {
    resetInitialBinding(instance, key);
    resetOutputValue(instance, key);
  }
  recordStub(instance, key, descriptor, shared);
  observeStub(instance, key, descriptor);
};

// Explicit values, including callbacks, use the same path as an assignment.
export const writeBinding = (instance: object, key: string | symbol, value: unknown): boolean => {
  const binding = getStubBinding(instance, key, Object.getOwnPropertyDescriptor(instance, key));
  if (!binding) {
    return false;
  }
  binding.set(value);
  // The binding clears the old payload before its setter can emit another event.
  recordStub(binding.instance, binding.key, { value }, false, getBindingOwner(binding));
  return true;
};

export const copyStub = (
  source: object,
  target: object,
  key: string | symbol,
  def?: PropertyDescriptor,
  replay = false,
): void => {
  if (def && !createsBindingCycle(target, key, def)) {
    // Replay preserves an explicitly removed accessor and the remaining function's identity.
    const shared = replay && (!def.get || !def.set);
    if (!shared) {
      isolateAccessors(source, key, def);
    }
    if (helperMockService.definePropertyDescriptor(target, key, def)) {
      // Keep notifications on the property. Only expose the scheduler if the caller supplied it.
      if (def.set && !isSuppliedScheduler(source, key, def.set)) {
        def.set = getStubSetter(def.set);
      }
      rememberStub(target, key, def, shared);
    }
  }
};

// Check the spy API without reading user getters on the callback or its metadata.
const hasSpyMethod = (value: object, field: string, method: string): boolean => {
  const member: unknown = Object.getOwnPropertyDescriptor(value, field)?.value;
  return typeof member === 'object' && typeof helperExtractPropertyDescriptor(member, method)?.value === 'function';
};

export const isJasmineSpy = (value: object) =>
  hasSpyMethod(value, 'and', 'returnValue') && hasSpyMethod(value, 'calls', 'count');

export const isStub = (value: unknown): value is object =>
  typeof value === 'function' &&
  (Object.getOwnPropertyDescriptor(value, '__ngMocks')?.value === true ||
    Object.getOwnPropertyDescriptor(value, '_isMockFunction')?.value === true ||
    isJasmineSpy(value) ||
    !!getGeneratedSpyFactory(value));

export const stubMember = <T>(instance: object, name: string | symbol, accessType?: 'get' | 'set'): T => {
  const own = Object.getOwnPropertyDescriptor(instance, name);
  const field = accessType ?? 'value';
  const binding = accessType ? undefined : getStubBinding(instance, name, own);
  const existing = binding ? binding.value : getStubValue(own, field);
  const supplied = replacements.get(binding ? getBindingOwner(binding) : instance)?.get(binding?.key ?? name);
  if (
    own &&
    ((!own.configurable && (!own.writable || accessType)) ||
      isStub(existing) ||
      (typeof existing === 'function' &&
        (supplied?.[field] === existing || getStubValue(supplied, field) === existing)))
  ) {
    // The caller can supply a setter that another fixture already scheduled.
    const member = field === 'set' && own.set === supplied?.set ? own.set : existing;
    return member;
  }

  // Replacing one accessor must preserve the other, even on a prototype.
  const def = own ?? (accessType && helperExtractPropertyDescriptor(instance, name));
  if (def && accessType) {
    const other = getStubValue(def, accessType === 'get' ? 'set' : 'get');
    if (other && (!own || sharedAccessors.has(other))) {
      // Only the retained accessor needs a local copy before pairing.
      def[accessType] = undefined;
      isolateAccessors(instance, name, def);
    }
  }
  // Generating a method stub must not invoke a user setter.
  const target = binding?.accessor ? undefined : binding;
  const stub = createMock<T>(instance, name, def, accessType, undefined, target);
  registerSpyInstance(target?.instance ?? instance, 'stub');
  return stub;
};

export default <T = MockedFunction>(instance: any, name: string | symbol, ...args: Array<string | undefined>): T => {
  const accessType = args[0] === 'get' || args[0] === 'set' ? args[0] : undefined;
  const mockName = accessType || args.length > 1 ? args[1] : args[0];
  const def = Object.getOwnPropertyDescriptor(instance, name);
  return def?.[accessType ?? 'value'] || createMock(instance, name, def, accessType, mockName);
};
