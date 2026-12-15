import ngMocksUniverse from '../common/ng-mocks-universe';

import isObjectPrototype from './check.is-object-prototype';
import { CustomMockFunction } from './types';

const isContainer = (value: unknown): value is object => {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return Array.isArray(value) || !prototype || isObjectPrototype(prototype);
};

export const createSpyCache = () => {
  type SpyFactory = CustomMockFunction | undefined;
  const generated = new WeakMap<object, SpyFactory>();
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
    let index = 0;
    while (index < pending.length) {
      const value = pending[index];
      index += 1;
      if (typeof value === 'function' && generated.has(value)) {
        retained.add(generated.get(value));
        continue;
      }
      for (const key of [...Object.getOwnPropertyNames(value), ...Object.getOwnPropertySymbols(value)]) {
        const child = Object.getOwnPropertyDescriptor(value, key)?.value;
        if (!seen.has(child) && (generated.has(child) || isContainer(child))) {
          seen.add(child);
          pending.push(child);
        }
      }
    }
  };

  const track = (instance: unknown): void => {
    if (instance && (typeof instance === 'object' || typeof instance === 'function')) {
      try {
        trackChildren(instance);
      } catch {
        // A proxy can hide generated methods. Rebuild instead of rejecting an otherwise usable value.
        opaque = true;
      }
    }
  };

  return { matches, register, track };
};

export type SpyCache = ReturnType<typeof createSpyCache>;

export const getSpyCache = (): SpyCache | undefined => ngMocksUniverse.global.get('builder:config')?.spies;
