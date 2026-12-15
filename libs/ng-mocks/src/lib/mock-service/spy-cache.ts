import { isReference } from '../common/core.helpers';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';

import isObjectPrototype from './check.is-object-prototype';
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

const isContainer = (value: object): boolean => {
  if (typeof value === 'function') {
    return true;
  }
  const prototype = Object.getPrototypeOf(value);
  return (
    Array.isArray(value) || !prototype || isObjectPrototype(prototype) || value instanceof Map || value instanceof Set
  );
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
    // A callback can nest mocks in plain containers. Leave getters and unrelated class instances untouched.
    const pending: object[] = [instance];
    const seen = new Set<object>(pending);
    const enqueue = (child: unknown) => {
      if (isReference(child) && !seen.has(child) && (instances.has(child) || isContainer(child))) {
        seen.add(child);
        pending.push(child);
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
      // Collection entries have no own descriptors. Bypass any user-defined iteration methods.
      // Generated collection mocks inherit the prototype without the native storage.
      if (value instanceof Map && instances.get(value) !== 'mock') {
        Map.prototype.forEach.call(value, (item: unknown, key: unknown) => {
          enqueue(key);
          enqueue(item);
        });
      } else if (value instanceof Set && instances.get(value) !== 'mock') {
        Set.prototype.forEach.call(value, enqueue);
      }
      for (const key of [...Object.getOwnPropertyNames(value), ...Object.getOwnPropertySymbols(value)]) {
        // A callback can have its own mock members. Leave its prototype alone.
        if (typeof value === 'function' && key === 'prototype') {
          continue;
        }
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (descriptor) {
          enqueue(descriptor.value);
          enqueue(descriptor.get);
          enqueue(descriptor.set);
        }
      }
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
