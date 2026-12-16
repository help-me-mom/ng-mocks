import { isReference } from '../common/core.helpers';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import { getStubSetter } from '../mock-render/func.install-zoneless-input-scheduler';

import isObjectPrototype from './check.is-object-prototype';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import { getGeneratedAccessor } from './helper.mock-accessor';
import { CustomMockFunction } from './types';

// Mocks and stubs can predate the builder or come from a different package entry.
const instances = getGlobalState('spy:instances', () => new WeakMap<object, 'mock' | 'stub'>());

export const registerSpyInstance = (instance: object, kind: 'mock' | 'stub'): void => {
  // Stubbing a generated collection does not give it native storage.
  if (!instances.has(instance)) {
    instances.set(instance, kind);
  }
};

// A subclass can inherit a stub through an ordinary intermediate prototype.
const getSpyPrototype = (value: object): object | undefined => {
  let prototype = Object.getPrototypeOf(value);
  while (prototype && prototype !== Object.prototype && prototype !== Function.prototype) {
    if (instances.has(prototype)) {
      return prototype;
    }
    prototype = Object.getPrototypeOf(prototype);
  }
  return undefined;
};

const ownKeys = (value: object) => [...Object.getOwnPropertyNames(value), ...Object.getOwnPropertySymbols(value)];

const getSpyMembers = (value: object) => {
  const keys = ownKeys(value);
  let mock = instances.get(value) === 'mock';
  let prototype = getSpyPrototype(value);
  if (!prototype) {
    return { keys, mock, descriptor: Object.getOwnPropertyDescriptor };
  }

  // Only registered prototypes contribute keys. Resolve each key on the child so overrides hide inherited spies.
  const members = new Set(keys);
  while (prototype) {
    mock ||= instances.get(prototype) === 'mock';
    for (const key of ownKeys(prototype)) {
      members.add(key);
    }
    prototype = getSpyPrototype(prototype);
  }
  return { keys: members, mock, descriptor: helperExtractPropertyDescriptor };
};

const isContainer = (value: object): boolean => {
  if (typeof value === 'function') {
    return true;
  }
  const prototype = Object.getPrototypeOf(value);
  return (
    Array.isArray(value) ||
    !prototype ||
    isObjectPrototype(prototype) ||
    value instanceof Map ||
    value instanceof Set ||
    !!getSpyPrototype(value)
  );
};

const visitMembers = (value: object, visit: (child: unknown) => void): void => {
  const { keys, mock, descriptor: getDescriptor } = getSpyMembers(value);
  // Collection entries have no own descriptors. Bypass any user-defined iteration methods.
  // Generated collection mocks and their children lack native storage.
  if (!mock && value instanceof Map) {
    Map.prototype.forEach.call(value, (item: unknown, key: unknown) => {
      visit(key);
      visit(item);
    });
  } else if (!mock && value instanceof Set) {
    Set.prototype.forEach.call(value, visit);
  }
  for (const key of keys) {
    // A callback can have its own mock members. Leave its prototype alone.
    if (typeof value === 'function' && key === 'prototype') {
      continue;
    }
    const descriptor = getDescriptor(value, key);
    if (descriptor) {
      visit(descriptor.value);
      visit(descriptor.get);
      visit(getStubSetter(descriptor.set));
    }
  }
};

export const createSpyCache = () => {
  type SpyFactory = CustomMockFunction | undefined;
  const generated = new WeakMap<object, SpyFactory>();
  const delegates = new WeakMap<object, object>();
  const retained = new Set<SpyFactory>();
  let opaque = false;

  const matches = (factory: SpyFactory): boolean =>
    !opaque && (retained.size === 0 || (retained.size === 1 && retained.has(factory)));

  const register = (mock: object, factory?: SpyFactory): void => {
    generated.set(mock, factory);
  };

  const trackChildren = (instance: object): void => {
    const pending: object[] = [instance];
    const seen = new Set<object>(pending);
    const enqueue = (child: unknown) => {
      if (isReference(child) && !seen.has(child)) {
        seen.add(child);
        pending.push(child);
      }
    };
    const enqueueSpy = (child: unknown) => {
      if (
        isReference(child) &&
        (instances.has(child) ||
          generated.has(child) ||
          delegates.has(child) ||
          getGeneratedAccessor(child) ||
          getSpyPrototype(child))
      ) {
        enqueue(child);
      }
    };
    // A nested service can hold mocks directly or in a collection. Avoid walking its dependency graph.
    const inspectField = (child: unknown) => {
      enqueueSpy(child);
      if (isReference(child) && !seen.has(child) && isContainer(child)) {
        visitMembers(child, enqueueSpy);
      }
    };
    let index = 0;
    while (index < pending.length) {
      const value = pending[index];
      index += 1;
      if (typeof value === 'function') {
        if (generated.has(value)) {
          retained.add(generated.get(value));
        }
        enqueue(delegates.get(value));
        enqueue(getGeneratedAccessor(value)?.value);
      }
      visitMembers(value, value === instance || instances.has(value) || isContainer(value) ? enqueue : inspectField);
    }
  };

  const track = (instance: unknown): void => {
    if (isReference(instance)) {
      try {
        trackChildren(instance);
      } catch {
        // A proxy can hide generated methods. Rebuild instead of rejecting an otherwise usable value.
        opaque = true;
      }
    }
  };

  return { delegates, matches, register, track };
};

export type SpyCache = ReturnType<typeof createSpyCache>;

export const getSpyCache = (): SpyCache | undefined => ngMocksUniverse.global.get('builder:config')?.spies;
