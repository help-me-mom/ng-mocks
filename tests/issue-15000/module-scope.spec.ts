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

@NgModule({})
class ConfigModule {}

const configured = {
  ngModule: ConfigModule,
  providers: [{ provide: CONFIG, useValue: 'configured' }],
};

@NgModule({ imports: [configured] })
class WrapperParentModule {}

@Injectable({ providedIn: WrapperParentModule })
class ParentService {
  public constructor(public readonly module: WrapperParentModule) {}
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

  it('mocks a nested provider when TestBed sets the same imports', () => {
    TestBed.overrideModule(ParentModule, {
      set: { imports: [BaseModule] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(ParentModule, CONFIG),
    );

    // The parent still imports BaseModule. Only its CONFIG provider changes.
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

  it('keeps the parent scope when mocking an imported wrapper provider', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(WrapperParentModule, CONFIG),
    );
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(ParentService).module).toBe(
      ngMocks.get(WrapperParentModule),
    );
  });

  it('mocks a wrapper provider when TestBed sets the same imports', () => {
    TestBed.overrideModule(WrapperParentModule, {
      set: { imports: [configured] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(WrapperParentModule, CONFIG),
    );

    // Reapplying the original wrapper would restore its real CONFIG value.
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(ParentService).module).toBe(
      ngMocks.get(WrapperParentModule),
    );
  });

  it('keeps the parent scope when an unrelated mock accompanies the wrapper', () => {
    @NgModule({ providers: [{ provide: 'other', useValue: 'real' }] })
    class OtherModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(WrapperParentModule, [
        CONFIG,
        { ngModule: OtherModule },
      ]),
    ).overrideModule(WrapperParentModule, {
      add: { providers: [{ provide: 'added', useValue: 'parent' }] },
    });

    // Only the wrapper provider changed. The parent still owns the service.
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get<string>('other')).toBe('');
    expect(ngMocks.get(ParentService).module).toBe(
      ngMocks.get(WrapperParentModule),
    );
    expect(ngMocks.get<string>('added')).toBe('parent');
  });

  it('keeps a removed wrapper out of the parent scope when mocking its provider', () => {
    TestBed.overrideModule(WrapperParentModule, {
      remove: { imports: [configured] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(WrapperParentModule, CONFIG),
    );

    expect(() => ngMocks.get(ConfigModule)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(ParentService).module).toBe(
      ngMocks.get(WrapperParentModule),
    );
  });

  it('updates a cached kept module when TestBed adds a provider', async () => {
    const added = new InjectionToken<string>('added');
    const builder = MockBuilder().keep(BaseModule).exclude(CONFIG);
    builder.build();

    // Excluding CONFIG can give the builder a separate module class.
    TestBed.overrideModule(BaseModule, {
      add: { providers: [{ provide: added, useValue: 'added' }] },
    });
    await builder;
    expect(ngMocks.get(added)).toBe('added');
    expect(() => ngMocks.get(CONFIG)).toThrow();

    TestBed.resetTestingModule();
    await builder;
    expect(() => ngMocks.get(added)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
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
