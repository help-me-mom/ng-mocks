import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockModule, ngMocks } from 'ng-mocks';

@Injectable()
class Service {
  public read(): string {
    return 'real';
  }
}

const TOKEN = new InjectionToken<Service>('service');
let factory: (() => Service) | undefined;

class Recipe {
  public readonly provide = TOKEN;
  public readonly useClass = Service;

  public get useFactory() {
    return factory;
  }
}

const LOG = new InjectionToken<string[]>('log');

@NgModule({
  providers: [
    new Recipe(),
    { provide: LOG, useValue: 'once', multi: true },
  ],
})
class TargetModule {}

@NgModule({ imports: [TargetModule] })
class FeatureModule {}

// View Engine compiles the class first. Ivy selects an active factory.
const ivy = 'ɵmod' in TargetModule;

/**
 * A cached module could keep a stale provider when a useFactory getter changed.
 * Check class and factory selection in MockModule and MockBuilder without calling the real factory.
 * Reuse unchanged or excluded providers so repeated imports register a multi entry only once.
 */
describe('MockBuilder:optional factory', () => {
  let calls = 0;

  beforeEach(() => {
    calls = 0;
    factory = () => {
      calls += 1;
      return new Service();
    };
  });

  afterEach(() => {
    ngMocks.globalWipe(TOKEN);
    ngMocks.globalWipe(LOG);
    ngMocks.reset();
  });

  it('keeps one registration when an unchanged module is imported twice', () => {
    ngMocks.globalKeep(LOG);
    TestBed.configureTestingModule({
      imports: [MockModule(FeatureModule), MockModule(TargetModule)],
    });
    expect(ngMocks.get(LOG)).toEqual(['once']);
    expect(calls).toBe(0);
  });

  it('reuses the module when the optional provider is excluded', () => {
    ngMocks.globalExclude(TOKEN);
    const first = MockModule(TargetModule);
    expect(MockModule(TargetModule)).toBe(first);
  });

  it('reuses the builder when an excluded getter is the only recipe', () => {
    const create = () => {
      calls += 1;
      return new Service();
    };
    @NgModule({
      providers: [
        {
          provide: TOKEN,
          get useFactory() {
            return create;
          },
        },
      ],
    })
    class FactoryModule {}

    const builder = MockBuilder().mock(FactoryModule).exclude(TOKEN);
    const first = builder.build();
    expect(builder.build().imports![0]).toBe(first.imports![0]);
    expect(calls).toBe(0);
  });

  it('reuses the builder when an excluded provider can switch recipes', () => {
    const builder = MockBuilder().mock(TargetModule).exclude(TOKEN);
    const first = builder.build();
    factory = undefined;
    const next = builder.build();
    expect(next.imports![0]).toBe(first.imports![0]);
    TestBed.configureTestingModule(next);
    expect(() => ngMocks.get(TOKEN)).toThrow();
    expect(calls).toBe(0);
  });

  it('reuses a configured module when the optional factory remains absent', () => {
    @NgModule({})
    class WrapperModule {}

    const builder = MockBuilder().mock({
      ngModule: WrapperModule,
      providers: [
        { provide: TOKEN, useClass: Service, useFactory: undefined },
      ],
    });
    const first = builder.build();
    const next = builder.build();
    expect(next.imports![0]).toBe(first.imports![0]);
    TestBed.configureTestingModule(next);
    const instance = ngMocks.get(TOKEN);
    expect(isMockOf(instance, Service)).toBe(true);
    expect(instance.read()).toBeUndefined();
  });

  it('lets Angular choose the active factory or class', () => {
    TestBed.configureTestingModule({ imports: [TargetModule] });
    expect(ngMocks.get(TOKEN).read()).toBe('real');
    expect(calls).toBe(ivy ? 1 : 0);

    TestBed.resetTestingModule();
    factory = undefined;
    TestBed.configureTestingModule({ imports: [TargetModule] });
    expect(ngMocks.get(TOKEN).read()).toBe('real');
    expect(calls).toBe(ivy ? 1 : 0);
  });

  it('selects the class when a cached module no longer has a factory', () => {
    MockModule(TargetModule);
    factory = undefined;
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });

    const service = ngMocks.get(TOKEN);
    expect(isMockOf(service, Service)).toBe(true);
    expect(service.read()).toBeUndefined();
    expect(calls).toBe(0);
  });

  it('selects the class when a reused builder no longer has a factory', async () => {
    const builder = MockBuilder().mock(TargetModule);
    builder.build();
    factory = undefined;
    await builder;

    const service = ngMocks.get(TOKEN);
    expect(isMockOf(service, Service)).toBe(true);
    expect(service.read()).toBeUndefined();
    expect(calls).toBe(0);
  });

  it('uses the factory mock when a previously absent factory becomes active', async () => {
    const active = factory;
    factory = undefined;
    const builder = MockBuilder().mock(TargetModule);
    builder.build();
    factory = active;
    await builder;

    expect(isMockOf(ngMocks.get(TOKEN), Service)).toBe(!ivy);
    expect(calls).toBe(0);
  });

  it('refreshes the module when a previously absent factory becomes active', () => {
    const active = factory;
    factory = undefined;
    MockModule(TargetModule);
    factory = active;
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });

    expect(isMockOf(ngMocks.get(TOKEN), Service)).toBe(!ivy);
    expect(calls).toBe(0);
  });
});
