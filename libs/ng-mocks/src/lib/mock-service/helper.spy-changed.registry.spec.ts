import coreDefineProperty from '../common/core.define-property';

import { spyChanged } from './helper.spy-changed';

/**
 * Jasmine cannot reset Jest's registry. Model its replaceable state and
 * the runner's name reset here. The package suites exercise resetAllMocks
 * with the actual CommonJS and ESM registries.
 */
describe('spyChanged:registry reset', () => {
  let state: object;
  let name: string;
  const source = Object.assign(() => undefined, {
    _isMockFunction: true,
    mockImplementation: () => undefined,
    getMockImplementation: () => undefined,
    getMockName: () => 'jest.fn()',
  });
  const runner = {
    fn: () => ({
      mockName: (value: string) => {
        name = value;
        return { getMockName: () => name };
      },
    }),
  };
  const globals = new Map<string, PropertyDescriptor | undefined>();
  beforeEach(() => {
    for (const key of ['jest', 'ngMocksJestEsm']) {
      globals.set(
        key,
        Object.getOwnPropertyDescriptor(globalThis, key),
      );
    }
    state = {};
    Object.defineProperty(source, 'mock', {
      configurable: true,
      get: () => state,
      set: (value: object) => {
        state = value;
      },
    });
  });
  afterEach(() => {
    for (const [key, descriptor] of globals) {
      if (descriptor) {
        Object.defineProperty(globalThis, key, descriptor);
      } else {
        Reflect.deleteProperty(globalThis, key);
      }
    }
  });

  it('can compare a standalone spy without a runner registry', () => {
    const changed = spyChanged(source)!;
    state = {};
    expect(changed()).toBe(false);
    source.mockImplementation();
    expect(changed()).toBe(true);
  });

  it('distinguishes cleared call state from reset implementations in the same registry', () => {
    coreDefineProperty(globalThis, 'jest', runner);
    const first = spyChanged(source)!;
    const second = spyChanged(source)!;
    state = {};
    expect(first()).toBe(false);
    expect(second()).toBe(false);
    name = 'jest.fn()';
    expect(first()).toBe(true);
    expect(second()).toBe(true);
    expect(spyChanged(source)!()).toBe(false);
    name = 'jest.fn()';
  });

  it('tracks the registry provided through the ESM entry point', () => {
    coreDefineProperty(globalThis, 'ngMocksJestEsm', runner);
    const changed = spyChanged(source)!;
    expect(changed()).toBe(false);
    name = 'jest.fn()';
    expect(changed()).toBe(true);
  });
});
