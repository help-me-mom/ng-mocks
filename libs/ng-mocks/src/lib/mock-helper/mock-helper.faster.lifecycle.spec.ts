import { getTestBed } from '@angular/core/testing';

import funcGetGlobal from '../common/func.get-global';
import ngMocksUniverse from '../common/ng-mocks-universe';

import faster from './mock-helper.faster';

/**
 * Jasmine cannot reproduce a shared worker's aroundEach hook or an older TestBed.
 * Capture the hooks from ngMocks.faster to check the scope used by outer-setup
 * and the fixture ownership exercised in ng-mocks-faster/fixture-teardown.
 */
describe('mock-helper.faster:runner lifecycle', () => {
  const runner = funcGetGlobal();
  const bed = getTestBed() as unknown as {
    _activeFixtures: unknown[];
    shouldRethrowTeardownErrors(): boolean;
    destroyActiveFixtures(): void;
  };
  let original: typeof ngMocksUniverse.global;
  let fixtures: unknown[];
  let rethrow: PropertyDescriptor | undefined;
  let destroy: PropertyDescriptor | undefined;
  let startSuite: () => void;
  let startTest: () => void;
  let endTest: () => void;
  let around: (run: () => Promise<void>) => Promise<void>;

  beforeEach(() => {
    original = ngMocksUniverse.global;
    ngMocksUniverse.global = new Map(original);
    ngMocksUniverse.global.set('bullet:stack', []);
    fixtures = bed._activeFixtures;
    bed._activeFixtures = [];
    rethrow = Object.getOwnPropertyDescriptor(
      bed,
      'shouldRethrowTeardownErrors',
    );
    destroy = Object.getOwnPropertyDescriptor(
      bed,
      'destroyActiveFixtures',
    );
    const hooks = {
      beforeAll: runner.beforeAll,
      beforeEach: runner.beforeEach,
      afterEach: runner.afterEach,
      afterAll: runner.afterAll,
    };
    const previous = Object.getOwnPropertyDescriptor(
      runner,
      'aroundEach',
    );
    try {
      runner.beforeAll = (callback: () => void) => {
        startSuite = callback;
      };
      runner.beforeEach = (callback: () => void) => {
        startTest = callback;
      };
      runner.afterEach = (callback: () => void) => {
        endTest = callback;
      };
      runner.afterAll = () => undefined;
      runner.aroundEach = (callback: typeof around) => {
        around = callback;
      };
      faster();
    } finally {
      Object.assign(runner, hooks);
      if (previous) {
        Object.defineProperty(runner, 'aroundEach', previous);
      } else {
        delete runner.aroundEach;
      }
    }
  });

  afterEach(() => {
    bed._activeFixtures = fixtures;
    ngMocksUniverse.global = original;
    // Restore both methods before Angular's afterEach resets TestBed.
    if (destroy) {
      Object.defineProperty(bed, 'destroyActiveFixtures', destroy);
    } else {
      Reflect.deleteProperty(bed, 'destroyActiveFixtures');
    }
    if (rethrow) {
      Object.defineProperty(
        bed,
        'shouldRethrowTeardownErrors',
        rethrow,
      );
    } else {
      Reflect.deleteProperty(bed, 'shouldRethrowTeardownErrors');
    }
  });

  it('enters the test scope before the first outer hook on a shared worker', async () => {
    startSuite();
    const shared = ngMocksUniverse.global.get('bullet:stack:id');
    let completed = false;
    await around(async () => {
      const active = ngMocksUniverse.global.get('bullet:stack:id');
      expect(active).not.toBe(shared);
      startTest();
      expect(ngMocksUniverse.global.get('bullet:stack:id')).toBe(
        active,
      );
      endTest();
      await Promise.resolve();
      completed = true;
    });
    expect(completed).toBe(true);
    expect(ngMocksUniverse.global.get('bullet:stack:id')).toBe(
      shared,
    );
  });

  it('cleans up the last test when the runner skipped suite setup', () => {
    startTest();
    let destroyed = 0;
    bed._activeFixtures.push({
      destroy: () => {
        destroyed += 1;
      },
    });
    Object.defineProperty(bed, 'shouldRethrowTeardownErrors', {
      configurable: true,
      value: undefined,
    });
    endTest();
    expect(destroyed).toBe(1);
    expect(bed._activeFixtures).toEqual([]);
    expect(ngMocksUniverse.global.has('bullet:stack:id')).toBe(false);
  });

  it('retains the shared fixture when Angular cannot report a teardown failure', () => {
    startSuite();
    const shared = {
      ngMocksStackId: ngMocksUniverse.global.get('bullet:stack:id'),
    };
    startTest();
    const local = {
      ngMocksStackId: ngMocksUniverse.global.get('bullet:stack:id'),
    };
    bed._activeFixtures.push(shared, local);
    const failure = new Error('fixture reporter failed');
    bed.shouldRethrowTeardownErrors = () => false;
    bed.destroyActiveFixtures = () => {
      expect(bed._activeFixtures).toEqual([local]);
      throw failure;
    };
    expect(endTest).toThrow(failure);
    expect(bed._activeFixtures).toEqual([shared]);
    expect(local.ngMocksStackId).toBeUndefined();
  });
});
