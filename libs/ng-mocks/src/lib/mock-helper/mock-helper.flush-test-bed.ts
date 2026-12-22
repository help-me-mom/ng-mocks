import { getTestBed } from '@angular/core/testing';

import { resetAccessorEffects } from '../common/ng-mocks-form-listeners';
import { resetInjectedDeclarations, resetInjectedInstances } from '../common/ng-mocks-injected-declarations';
import { resetSpyInjectors } from '../common/ng-mocks-test-bed-injection';
import ngMocksUniverse from '../common/ng-mocks-universe';

import { duringTestBedTeardown } from './mock-helper.faster-overrides';

export default (reuseModule = false): void => {
  const testBed: any = getTestBed();
  try {
    if (testBed.shouldTearDownTestingModule !== undefined && testBed.shouldTearDownTestingModule()) {
      // Match Angular's reset order while preserving the configured testing module.
      duringTestBedTeardown(() => {
        try {
          testBed.destroyActiveFixtures?.();
        } finally {
          testBed.tearDownTestingModule();
        }
      });
    }
  } finally {
    resetSpyInjectors();
    resetAccessorEffects();
    testBed._instantiated = false;
    testBed._moduleFactory = undefined;
    testBed._testModuleRef = null;
    // View Engine publishes the new module only after its constructors have run.
    /* istanbul ignore if: View Engine compatibility suites */
    if ('_moduleRef' in testBed) {
      testBed._moduleRef = null;
    }
    // Fixture destruction can still call TestBed.inject on the outgoing module.
    if (reuseModule) {
      // The next injector creates fresh mocks from the same compiled providers.
      ngMocksUniverse.global.get('builder:config')?.resetInstances?.();
      resetInjectedInstances();
    } else {
      resetInjectedDeclarations();
    }
  }
};
