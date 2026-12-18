import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

// @see https://github.com/help-me-mom/ng-mocks/issues/15749
describe('MockModule:cached removal', () => {
  it('registers a kept multi provider once when TestBed removes an excluded provider', () => {
    const CONFIG = new InjectionToken<string>('config');
    const MULTI = new InjectionToken<string[]>('multi');
    const excluded = { provide: CONFIG, useValue: 'real' };
    @NgModule({
      providers: [
        excluded,
        { provide: MULTI, useValue: 'child', multi: true },
      ],
    })
    class ChildModule {}
    @NgModule({ imports: [ChildModule] })
    class ParentModule {}

    ngMocks.globalKeep(ChildModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const first = MockModule(ParentModule);
      // The generated child already omits the excluded provider.
      TestBed.overrideModule(ChildModule, {
        remove: { providers: [excluded] },
      });
      const second = MockModule(ParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });

      expect(ngMocks.get(MULTI)).toEqual(['child']);
      expect(() => ngMocks.get(CONFIG)).toThrow();
      expect(second).toBe(first);
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(ChildModule);
    }
  });
});
