import { jest } from '@jest/globals';
import { MockService } from 'ng-mocks';

describe('package entries:legacy collections', () => {
  // Load the entry during suite setup because it registers test hooks.
  // The Angular 5 ES5 target provides Map, Set and WeakMap.
  const descriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'WeakSet',
  )!;
  // The ESM test setup already initialized the shared collections.
  const universe = Object.getOwnPropertyDescriptor(
    window,
    'ngMocksUniverse',
  )!;
  let commonJs: typeof import('ng-mocks');
  try {
    Object.defineProperty(window, 'ngMocksUniverse', {
      value: undefined,
    });
    Object.defineProperty(globalThis, 'WeakSet', {
      value: undefined,
    });
    commonJs =
      jest.requireActual<typeof import('ng-mocks')>('ng-mocks');
  } finally {
    Object.defineProperty(globalThis, 'WeakSet', descriptor);
    Object.defineProperty(window, 'ngMocksUniverse', universe);
  }

  it('loads the CommonJS entry when only WeakMap is available for weak references', () => {
    expect(commonJs.ngMocks).toBeDefined();
    expect(commonJs.MockService).toBeDefined();
    expect(commonJs.MockService).not.toBe(MockService);
  });
});
