import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');

@NgModule({ providers: [{ provide: CONFIG, useValue: 'base' }] })
class BaseModule {}

@NgModule({ imports: [BaseModule] })
class ParentModule {}

@Injectable({ providedIn: BaseModule })
class ScopedService {
  public constructor(public readonly module: BaseModule) {}
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:module scope', () => {
  it('keeps a module-scoped service when mocking another provider', () => {
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG));

    // Angular checks the imported module type before it creates the service.
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(ScopedService).module).toBe(
      ngMocks.get(BaseModule),
    );
  });

  it('keeps the scope of a nested module when its provider changes', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(ParentModule, CONFIG),
    );
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(ScopedService).module).toBe(
      ngMocks.get(BaseModule),
    );
  });

  it('keeps the scope of a globally kept nested module', () => {
    ngMocks.globalKeep(BaseModule);
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(ParentModule, CONFIG),
      );
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(ngMocks.get(ScopedService).module).toBe(
        ngMocks.get(BaseModule),
      );
    } finally {
      ngMocks.globalWipe(BaseModule);
    }
  });

  it('preserves the module scope alongside an unrelated mock', () => {
    @NgModule({ providers: [{ provide: 'extra', useValue: 'real' }] })
    class ExtraModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, [CONFIG, { ngModule: ExtraModule }]),
    );
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(ScopedService).module).toBe(
      ngMocks.get(BaseModule),
    );
  });

  it('keeps the original module after an equivalent direct builder request', () => {
    // The builder can return a generated module for the same provider choices.
    MockBuilder(NG_MOCKS_ROOT_PROVIDERS)
      .keep(CONFIG, { dependency: true })
      .exclude(CONFIG)
      .keep(BaseModule, {
        export: false,
        exportAll: false,
        onRoot: true,
      })
      .build();

    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, null, CONFIG),
    );
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(ScopedService).module).toBe(
      ngMocks.get(BaseModule),
    );
  });
});
