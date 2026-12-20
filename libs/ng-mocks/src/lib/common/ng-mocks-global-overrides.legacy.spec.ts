import { Component } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import mockHelperFasterInstall from '../mock-helper/mock-helper.faster-install';

import './ng-mocks-global-overrides';

@Component({
  selector: 'legacy-target',
  standalone: false,
  template: '',
})
class TargetComponent {}

/**
 * Older TestBed implementations lack the modern teardown callbacks.
 * Exercise the legacy reset path and check that pending overrides are restored.
 */
describe('ng-mocks-global-overrides:legacy cleanup', () => {
  it('restores pending overrides when Angular has no teardown methods', () => {
    // The root TestBed always has both methods. Exercise the hook with the View Engine API.
    const bed = getTestBed();
    const owner: typeof TestBed & {
      ngMocksOverrides?: Map<unknown, unknown>;
    } = TestBed;
    const overrides = owner.ngMocksOverrides;
    const destroy = Object.getOwnPropertyDescriptor(
      bed,
      'destroyActiveFixtures',
    );
    const teardown = Object.getOwnPropertyDescriptor(
      bed,
      'shouldTearDownTestingModule',
    );
    const original = { set: { template: 'restored' } };
    let restored = false;
    const apply = TestBed.overrideComponent;
    try {
      Object.defineProperty(bed, 'destroyActiveFixtures', {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(bed, 'shouldTearDownTestingModule', {
        configurable: true,
        value: undefined,
      });
      owner.ngMocksOverrides = new Map([[TargetComponent, original]]);
      TestBed.overrideComponent = (component, override) => {
        restored =
          component === TargetComponent && override === original;
        return TestBed;
      };
      const reset = mockHelperFasterInstall().after[0](
        () => bed,
        TestBed,
      );
      expect(reset()).toBe(bed);
      expect(restored).toBe(true);
      expect(owner.ngMocksOverrides).toBeUndefined();
    } finally {
      TestBed.overrideComponent = apply;
      owner.ngMocksOverrides = overrides;
      if (destroy) {
        Object.defineProperty(bed, 'destroyActiveFixtures', destroy);
      } else {
        Reflect.deleteProperty(bed, 'destroyActiveFixtures');
      }
      if (teardown) {
        Object.defineProperty(
          bed,
          'shouldTearDownTestingModule',
          teardown,
        );
      } else {
        Reflect.deleteProperty(bed, 'shouldTearDownTestingModule');
      }
    }
  });
});
