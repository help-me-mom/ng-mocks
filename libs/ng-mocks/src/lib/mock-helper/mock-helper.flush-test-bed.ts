import { getTestBed } from '@angular/core/testing';

import { resetInjectedDeclarations, resetInjectedInstances } from '../common/ng-mocks-injected-declarations';

export default (reuseModule = false): void => {
  const testBed: any = getTestBed();
  // TestBed.inject seeds are scoped to the current testing module and must not leak after a flush.
  if (reuseModule) {
    resetInjectedInstances();
  } else {
    resetInjectedDeclarations();
  }
  try {
    if (testBed.shouldTearDownTestingModule !== undefined && testBed.shouldTearDownTestingModule()) {
      // Match Angular's reset order while preserving the configured testing module.
      try {
        testBed.destroyActiveFixtures?.();
      } finally {
        testBed.tearDownTestingModule();
      }
    }
  } finally {
    testBed._instantiated = false;
    testBed._moduleFactory = undefined;
    testBed._testModuleRef = null;
  }
};
