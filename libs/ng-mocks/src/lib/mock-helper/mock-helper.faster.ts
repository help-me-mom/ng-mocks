import { ComponentFixture, getTestBed, TestBed } from '@angular/core/testing';

import funcGetGlobal from '../common/func.get-global';
import ngMocksUniverse from '../common/ng-mocks-universe';

import mockHelperFasterInstall from './mock-helper.faster-install';
import { duringTestBedTeardown, resetFasterTestBed, restoreSharedSetup } from './mock-helper.faster-overrides';
import mockHelperFlushTestBed from './mock-helper.flush-test-bed';

const resetFixtures = (id: object) => {
  type Fixture = ComponentFixture<unknown> & { ngMocksStackId?: object };
  const bed = getTestBed() as unknown as {
    _activeFixtures: Fixture[];
    shouldRethrowTeardownErrors?: () => boolean;
    destroyActiveFixtures?: () => void;
  };
  const activeFixtures = bed._activeFixtures || /* istanbul ignore next */ [];
  const pending: Fixture[] = [];
  const useAngular = bed.shouldRethrowTeardownErrors?.() === false;

  const errors: unknown[] = [];
  let active = 0;
  for (let i = activeFixtures.length - 1; i >= 0; i -= 1) {
    if (!activeFixtures[i].ngMocksStackId || activeFixtures[i].ngMocksStackId === id) {
      activeFixtures[i].ngMocksStackId = undefined;
      try {
        if (useAngular && bed.destroyActiveFixtures) {
          pending.push(activeFixtures[i]);
        } else {
          activeFixtures[i].destroy();
        }
      } catch (error) {
        errors.push(error);
      }
      activeFixtures.splice(i, 1);
    } else {
      active += 1;
    }
  }
  if (pending.length > 0) {
    // Let Angular report teardown failures. Outer suites still own their fixtures.
    bed._activeFixtures = pending;
    try {
      bed.destroyActiveFixtures!();
    } catch (error) {
      errors.push(error);
    } finally {
      bed._activeFixtures = activeFixtures;
    }
  }
  if (active === 0) {
    try {
      mockHelperFlushTestBed(true);
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 0) {
    throw errors[0];
  }
};

const idAdd = (id: any) => {
  const bulletStack: any[] = ngMocksUniverse.global.get('bullet:stack') ?? [];
  bulletStack.push(id);
  ngMocksUniverse.global.set('bullet:stack', bulletStack);
  ngMocksUniverse.global.set('bullet:stack:id', id);
};
const idRemove = (id: any) => {
  const bulletStack: any[] = ngMocksUniverse.global.get('bullet:stack');
  bulletStack.splice(bulletStack.indexOf(id), 1);
  if (bulletStack.length > 0) {
    ngMocksUniverse.global.set('bullet:stack:id', bulletStack[bulletStack.length - 1]);
  } else {
    ngMocksUniverse.global.delete('bullet:stack:id');
  }

  duringTestBedTeardown(() => resetFixtures(id));
};

export default () => {
  mockHelperFasterInstall();

  const idEach = {};
  const idAll = { shared: true, each: idEach, setup: [] as Array<() => void> };

  beforeAll(() => {
    if (ngMocksUniverse.global.has('bullet:customized')) {
      TestBed.resetTestingModule();
    }
    ngMocksUniverse.global.set('bullet', true);
    idAdd(idAll);
  });

  // A shared worker can keep TestBed but clear file-level hooks between files.
  // Enter this test's scope before an outer beforeEach configures the module.
  const aroundEach = funcGetGlobal().aroundEach;
  if (typeof aroundEach === 'function') {
    aroundEach((run: () => Promise<void>) => {
      ngMocksUniverse.global.set('bullet:stack:id', idEach);
      return run();
    });
  }
  beforeEach(() => idAdd(idEach));
  afterEach(() => {
    idRemove(idEach);
    if (ngMocksUniverse.global.get('bullet:stack:id')?.shared) {
      return restoreSharedSetup();
    }
    return undefined;
  });

  afterAll(() => {
    const errors: unknown[] = [];
    try {
      idRemove(idAll);
    } catch (error) {
      errors.push(error);
    }
    // Only registrations from the completed group need to leave the shared module.
    const owner = ngMocksUniverse.global.get('bullet:customized');
    if (owner?.shared && owner !== idAll && (idAll.setup.length > 0 || owner.builderScope === idEach)) {
      owner.changed = true;
    }
    // A completed inner suite must leave its outer suite's fixture and module alive.
    if (!ngMocksUniverse.global.has('bullet:stack:id')) {
      ngMocksUniverse.global.delete('bullet');
      // Native overrides can change the compiler without calling configureTestingModule.
      try {
        TestBed.resetTestingModule();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length > 0) {
      throw errors[0];
    }
    // A sibling can inject or render in beforeAll without installing another hook.
    if (ngMocksUniverse.global.has('bullet:stack:id')) {
      if (owner === idAll || owner === idEach) {
        resetFasterTestBed();
      } else {
        return restoreSharedSetup();
      }
    }
    return undefined;
  });
};
