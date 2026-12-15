import ngMocksUniverse from '../common/ng-mocks-universe';

import { CustomMockFunction } from './types';

export const createSpyCache = () => {
  type SpyFactory = CustomMockFunction | undefined;
  const generated = new WeakMap<object, SpyFactory>();
  const retained = new Set<SpyFactory>();

  const matches = (factory: SpyFactory): boolean =>
    retained.size === 0 || (retained.size === 1 && retained.has(factory));

  const register = (mock: object, factory?: SpyFactory): void => {
    generated.set(mock, factory);
  };

  const track = (instance: unknown): void => {
    if (!instance || (typeof instance !== 'object' && typeof instance !== 'function')) {
      return;
    }
    // A callback can return a container or a callable partial. Only follow generated children.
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
        if (generated.has(child) && !seen.has(child)) {
          seen.add(child);
          pending.push(child);
        }
      }
    }
  };

  return { matches, register, track };
};

export type SpyCache = ReturnType<typeof createSpyCache>;

export const getSpyCache = (): SpyCache | undefined => ngMocksUniverse.global.get('builder:config')?.spies;
