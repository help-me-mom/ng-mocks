import { InjectionToken, NgModule } from '@angular/core';

import { ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<string>('VALUE');

@NgModule({})
class TargetModule {}

describe('ng-mocks-global-keep:wrapper providers', () => {
  it('reads the entries of a shared provider list once', () => {
    let reads = 0;
    const providers = [{ provide: VALUE, useValue: 'kept' }];
    Object.defineProperty(providers, 0, {
      get: () => {
        reads += 1;
        return { provide: VALUE, useValue: 'kept' };
      },
    });
    const wrapper = { ngModule: TargetModule, providers };
    @NgModule({ imports: [wrapper, wrapper] })
    class ParentModule {}

    reads = 0;
    try {
      ngMocks.globalKeep(ParentModule, true);

      expect(reads).toBe(1);
    } finally {
      ngMocks.globalWipe(ParentModule);
      ngMocks.globalWipe(TargetModule);
      ngMocks.globalWipe(VALUE);
    }
  });

  it('reads a repeated wrapper once during a recursive keep', () => {
    let modules = 0;
    let providers = 0;
    let tokens = 0;
    const wrapper = {
      get ngModule() {
        modules += 1;
        return TargetModule;
      },
      get providers() {
        providers += 1;
        return [
          {
            get provide() {
              tokens += 1;
              return VALUE;
            },
            useValue: 'kept',
          },
        ];
      },
    };
    @NgModule({ imports: [wrapper, wrapper] })
    class RepeatedWrapperParentModule {}

    // Count only the reads during discovery. TestBed can read the imports again.
    modules = 0;
    providers = 0;
    tokens = 0;
    try {
      ngMocks.globalKeep(RepeatedWrapperParentModule, true);

      expect(modules).toBe(1);
      expect(providers).toBe(1);
      expect(tokens).toBe(1);
    } finally {
      ngMocks.globalWipe(RepeatedWrapperParentModule);
      ngMocks.globalWipe(TargetModule);
      ngMocks.globalWipe(VALUE);
    }
  });
});
