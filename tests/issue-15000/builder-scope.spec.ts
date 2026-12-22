import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');

@NgModule({ providers: [{ provide: CONFIG, useValue: 'base' }] })
class BaseModule {}

@NgModule({ imports: [BaseModule] })
class ParentModule {}

@Injectable({ providedIn: ParentModule })
class ParentService {
  public constructor(public readonly module: ParentModule) {}
}

@NgModule({
  imports: [
    {
      ngModule: BaseModule,
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    },
  ],
})
class ConfiguredParentModule {}

@Injectable({ providedIn: ConfiguredParentModule })
class ConfiguredService {
  public constructor(
    public readonly module: ConfiguredParentModule,
  ) {}
}

@Injectable({ providedIn: BaseModule })
class ScopedService {
  public constructor(public readonly module: BaseModule) {}
}

/**
 * Angular checks the imported module type when it creates a module-scoped service.
 * Changing a provider must keep the original module available for injection.
 * @see https://github.com/help-me-mom/ng-mocks/issues/15000
 */
describe('issue-15000:builder scope', () => {
  it('keeps the module scope while mocking a provider', async () => {
    await MockBuilder(BaseModule).mock(CONFIG, 'test');
    expect(ngMocks.get(CONFIG)).toBe('test');
    expect(ngMocks.get(ScopedService).module).toBe(
      ngMocks.get(BaseModule),
    );
  });

  it('keeps an imported module scope while mocking a provider', async () => {
    await MockBuilder(ParentModule).mock(CONFIG, 'test');
    expect(ngMocks.get(CONFIG)).toBe('test');
    expect(ngMocks.get(ScopedService).module).toBe(
      ngMocks.get(BaseModule),
    );
    expect(ngMocks.get(ParentModule)).toBeDefined();
  });

  it('applies a TestBed addition after building a provider override', () => {
    const added = new InjectionToken<string[]>('added');
    const metadata = MockBuilder(BaseModule)
      .mock(CONFIG, 'test')
      .build();
    TestBed.overrideModule(BaseModule, {
      add: {
        providers: [
          { provide: added, useValue: 'added', multi: true },
        ],
      },
    });
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(added)).toEqual(['added']);
    expect(ngMocks.get(CONFIG)).toBe('test');
    expect(ngMocks.get(ScopedService).module).toBe(
      ngMocks.get(BaseModule),
    );
  });

  it('lets TestBed replace the mocked provider after building', () => {
    const metadata = MockBuilder(BaseModule)
      .mock(CONFIG, 'test')
      .build();
    TestBed.overrideModule(BaseModule, {
      set: { providers: [{ provide: CONFIG, useValue: 'last' }] },
    });
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(CONFIG)).toBe('last');
    expect(ngMocks.get(ScopedService).module).toBe(
      ngMocks.get(BaseModule),
    );
  });

  it('removes a mocked provider by its original registration after building', () => {
    const config = { provide: CONFIG, useValue: 'base' };
    @NgModule({ providers: [config] })
    class LocalModule {}

    const metadata = MockBuilder(LocalModule)
      .mock(CONFIG, 'test')
      .build();
    TestBed.overrideModule(LocalModule, {
      remove: { providers: [config] },
    });
    TestBed.configureTestingModule(metadata);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('applies a TestBed addition after building an import exclusion', () => {
    const added = new InjectionToken<string[]>('added');
    const metadata = MockBuilder(ParentModule)
      .exclude(BaseModule)
      .build();
    TestBed.overrideModule(ParentModule, {
      add: {
        providers: [
          { provide: added, useValue: 'added', multi: true },
        ],
      },
    });
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(added)).toEqual(['added']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(ParentService).module).toBe(
      ngMocks.get(ParentModule),
    );
  });

  it('keeps the parent scope after excluding an import', async () => {
    await MockBuilder(ParentModule).exclude(BaseModule);
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(ParentService).module).toBe(
      ngMocks.get(ParentModule),
    );
  });

  it('keeps the parent scope after excluding a configured import', async () => {
    await MockBuilder(ConfiguredParentModule).exclude(BaseModule);
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(ConfiguredService).module).toBe(
      ngMocks.get(ConfiguredParentModule),
    );
  });

  it('keeps the module scope after excluding a provider and rebuilding', async () => {
    const builder = MockBuilder().keep(BaseModule).exclude(CONFIG);
    await builder;
    expect(() => ngMocks.get(CONFIG)).toThrow();
    const first = ngMocks.get(ScopedService);
    expect(first.module).toBe(ngMocks.get(BaseModule));

    TestBed.resetTestingModule();
    await builder;
    expect(() => ngMocks.get(CONFIG)).toThrow();
    const second = ngMocks.get(ScopedService);
    expect(second.module).toBe(ngMocks.get(BaseModule));
    expect(second.module).not.toBe(first.module);
  });
});
