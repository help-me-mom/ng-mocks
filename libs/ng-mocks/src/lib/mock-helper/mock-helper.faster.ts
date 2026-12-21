import { ComponentFixture, getTestBed, TestBed } from '@angular/core/testing';

import ngMocksUniverse from '../common/ng-mocks-universe';

import mockHelperFasterInstall, { trackModuleUse } from './mock-helper.faster-install';
import mockHelperFlushTestBed from './mock-helper.flush-test-bed';

const resetFixtures = (id: never) => {
  const activeFixtures: Array<ComponentFixture<any> & { ngMocksStackId?: any }> =
    (getTestBed() as any)._activeFixtures || /* istanbul ignore next */ [];

  const errors: unknown[] = [];
  let active = 0;
  for (let i = activeFixtures.length - 1; i >= 0; i -= 1) {
    if (!activeFixtures[i].ngMocksStackId || activeFixtures[i].ngMocksStackId === id) {
      activeFixtures[i].ngMocksStackId = undefined;
      try {
        activeFixtures[i].destroy();
      } catch (error) {
        errors.push(error);
      }
      activeFixtures.splice(i, 1);
    } else {
      active += 1;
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

  resetFixtures(id as never);
};

export default () => {
  mockHelperFasterInstall();

  const idAll = { reused: false };
  const idEach = {};

  beforeAll(() => {
    if (ngMocksUniverse.global.has('bullet:customized')) {
      TestBed.resetTestingModule();
    }
    ngMocksUniverse.global.set('bullet', idAll);
    idAdd(idAll);
  });

  beforeEach(() => {
    idAdd(idEach);
  });
  afterEach(() => {
    trackModuleUse(idAll);
    idRemove(idEach);
  });

  afterAll(() => {
    const errors: unknown[] = [];
    try {
      idRemove(idAll);
    } catch (error) {
      errors.push(error);
    }
    // A completed inner suite must leave its outer suite's fixture and module alive.
    const active = ngMocksUniverse.global.get('bullet:stack:id');
    if (active) {
      ngMocksUniverse.global.set('bullet', active);
    } else {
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
  });
};
