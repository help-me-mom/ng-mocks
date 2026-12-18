import {
  Component,
  ENVIRONMENT_INITIALIZER,
  importProvidersFrom,
  inject,
  Injectable,
  InjectionToken,
  makeEnvironmentProviders,
  ModuleWithProviders,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  isMockOf,
  MockBuilder,
  MockModule,
  ngMocks,
} from 'ng-mocks';

class Value {
  public constructor(public readonly label: string) {}
}

const CONFIG = new InjectionToken<Value>('issue-14933-config');
const FACTORY = new InjectionToken<Value>('issue-14933-factory');
const MULTI = new InjectionToken<string[]>('issue-14933-multi');
const originalValue = new Value('original');
const factoryValue = new Value('factory');
let constructorCalls = 0;
let factoryCalls = 0;

@Injectable()
class TargetService {
  public constructor() {
    constructorCalls += 1;
  }

  public read(): string {
    return 'real service';
  }
}

const initializations: Array<{
  service: TargetService;
  config: Value;
  factory: Value;
  multi: string[];
}> = [];
const configProvider = { provide: CONFIG, useValue: originalValue };
const factoryProvider = {
  provide: FACTORY,
  useFactory: () => {
    factoryCalls += 1;

    return factoryValue;
  },
};
const firstProvider = {
  provide: MULTI,
  multi: true,
  useValue: 'first',
};
const secondProvider = {
  provide: MULTI,
  multi: true,
  useValue: 'second',
};
const thirdProvider = {
  provide: MULTI,
  multi: true,
  useValue: 'third',
};
const initializerProvider = {
  provide: ENVIRONMENT_INITIALIZER,
  multi: true,
  useValue: () => {
    initializations.push({
      service: inject(TargetService),
      config: inject(CONFIG),
      factory: inject(FACTORY),
      multi: inject(MULTI),
    });
  },
};
const factoryProviders = [factoryProvider];

@NgModule({ providers: factoryProviders })
class ImportedModule {}

const importedProviders = importProvidersFrom(ImportedModule);
const baseProviders = [
  TargetService,
  configProvider,
  firstProvider,
  initializerProvider,
];
const lastProviders = [thirdProvider];
const orderedProviders = [secondProvider, lastProviders];
const innerProviders = [importedProviders, orderedProviders];
const innerWrapper = makeEnvironmentProviders(innerProviders);
const outerProviders = [baseProviders, innerWrapper];
const outerWrapper = makeEnvironmentProviders(outerProviders);
const wrappedProviders = [outerWrapper];
const ordinaryProviders = [
  baseProviders,
  factoryProviders,
  orderedProviders,
];
const importedDescriptor =
  Object.getOwnPropertyDescriptors(importedProviders);
const importedValues: unknown[] = Object.values(
  importedProviders,
).map(value => (Array.isArray(value) ? [...value] : value));
const innerDescriptor =
  Object.getOwnPropertyDescriptors(innerWrapper);
const outerDescriptor =
  Object.getOwnPropertyDescriptors(outerWrapper);

@NgModule({})
class TargetModule {}

@Injectable({ providedIn: 'root' })
class RootDependency {
  public read() {
    return 'real';
  }
}

// @see https://github.com/help-me-mom/ng-mocks/issues/14933
// Environment wrappers must preserve ordinary module-provider policy and order.
describe('issue-14933', () => {
  beforeEach(() => {
    constructorCalls = 0;
    factoryCalls = 0;
    initializations.length = 0;
  });

  afterEach(() => {
    expect(factoryProviders).toEqual([factoryProvider]);
    expect(baseProviders).toEqual([
      TargetService,
      configProvider,
      firstProvider,
      initializerProvider,
    ]);
    expect(lastProviders).toEqual([thirdProvider]);
    expect(orderedProviders).toEqual([secondProvider, lastProviders]);
    expect(innerProviders).toEqual([
      importedProviders,
      orderedProviders,
    ]);
    expect(outerProviders).toEqual([baseProviders, innerWrapper]);
    expect(wrappedProviders).toEqual([outerWrapper]);
    expect(ordinaryProviders).toEqual([
      baseProviders,
      factoryProviders,
      orderedProviders,
    ]);
    expect(
      Object.getOwnPropertyDescriptors(importedProviders),
    ).toEqual(importedDescriptor);
    expect<unknown[]>(Object.values(importedProviders)).toEqual(
      importedValues,
    );
    expect(Object.getOwnPropertyDescriptors(innerWrapper)).toEqual(
      innerDescriptor,
    );
    expect(Object.getOwnPropertyDescriptors(outerWrapper)).toEqual(
      outerDescriptor,
    );
    expect(configProvider.useValue).toBe(originalValue);
    expect(originalValue.label).toBe('original');
  });

  it('reuses a kept module with an environment provider group after a leaf override', () => {
    const flag = new InjectionToken<string>('flag');
    @NgModule({})
    class EnvironmentLeafModule {}
    @NgModule({
      imports: [EnvironmentLeafModule],
      providers: [
        makeEnvironmentProviders([configProvider, secondProvider]),
      ],
    })
    class KeptEnvironmentModule {}
    @NgModule({ imports: [KeptEnvironmentModule] })
    class EnvironmentRootModule {}

    ngMocks.globalKeep(KeptEnvironmentModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const first = MockModule(EnvironmentRootModule);
      TestBed.overrideModule(EnvironmentLeafModule, {
        add: { providers: [{ provide: flag, useValue: 'added' }] },
      });
      const second = MockModule(EnvironmentRootModule);

      // Excluding CONFIG leaves the same multi provider inside the group.
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(ngMocks.get(flag)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();
      expect(ngMocks.get(MULTI)).toEqual(['second']);
      expect(second).toBe(first);
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(KeptEnvironmentModule);
    }
  });

  it('registers a queued environment provider once across both parent builds', () => {
    @NgModule({ providers: [configProvider] })
    class QueuedEnvironmentModule {}
    @NgModule({ imports: [QueuedEnvironmentModule] })
    class EnvironmentParentModule {}

    ngMocks.globalKeep(QueuedEnvironmentModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const first = MockModule(EnvironmentParentModule);
      TestBed.overrideModule(QueuedEnvironmentModule, {
        add: {
          providers: [makeEnvironmentProviders([secondProvider])],
        },
      });
      const second = MockModule(EnvironmentParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(second).toBe(first);
      expect(ngMocks.get(MULTI)).toEqual(['second']);
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(QueuedEnvironmentModule);
    }
  });

  it('removes an environment wrapper after mocking a sibling provider', () => {
    const token = new InjectionToken<string>('value');
    const group = makeEnvironmentProviders([secondProvider]);
    @NgModule({
      providers: [
        firstProvider,
        group,
        thirdProvider,
        { provide: token, useValue: 'real' },
      ],
    })
    class GroupedProvidersModule {}

    // TestBed removes the whole wrapper from the configured module.
    TestBed.configureTestingModule(
      ngMocks.guts(GroupedProvidersModule, token),
    ).overrideModule(GroupedProvidersModule, {
      remove: { providers: [group] },
    });

    expect(ngMocks.get(token)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['first', 'third']);
  });

  it('leaves a mocked factory unread when removing another environment wrapper', () => {
    let reads = 0;
    const retained = makeEnvironmentProviders([
      {
        provide: FACTORY,
        get useFactory() {
          reads += 1;
          return () => factoryValue;
        },
      },
    ]);
    const removed = makeEnvironmentProviders([
      { provide: CONFIG, useFactory: () => originalValue },
    ]);
    @NgModule({ providers: [retained, removed] })
    class FactoryGroupsModule {}

    // Only the second group provides CONFIG. The first factory stays mocked.
    TestBed.configureTestingModule(
      ngMocks.guts(FactoryGroupsModule, FACTORY),
    ).overrideModule(FactoryGroupsModule, {
      remove: { providers: [removed] },
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(Object.keys(ngMocks.get(FACTORY))).toEqual([]);
    expect(reads).toBe(0);
  });

  it('mocks and excludes providers inside a kept environment wrapper', () => {
    const token = new InjectionToken<string>('value');
    const group = makeEnvironmentProviders([
      firstProvider,
      makeEnvironmentProviders([
        { provide: token, useValue: 'real' },
        factoryProvider,
      ]),
      secondProvider,
    ]);
    let reads = 0;
    Object.defineProperty(group, 'label', {
      enumerable: true,
      get: () => {
        reads += 1;
        return 'group';
      },
    });
    @NgModule({ providers: [group] })
    class NestedEnvironmentModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(NestedEnvironmentModule, token, FACTORY),
    );

    // Resolving the nested providers must leave unrelated metadata idle.
    expect(ngMocks.get(token)).toBe('');
    expect(() => ngMocks.get(FACTORY)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['first', 'second']);
    expect(reads).toBe(0);
  });

  it('uses the first provider list when reading an environment wrapper', async () => {
    const token = new InjectionToken<string>('value');
    const providers = [{ provide: token, useValue: 'first' }];
    const wrapper = makeEnvironmentProviders(providers);
    let reads = 0;
    Object.defineProperty(wrapper, 'ɵproviders', {
      get: () => {
        reads += 1;
        return reads === 1 ? providers : [];
      },
    });

    await MockBuilder().provide(wrapper);
    expect(ngMocks.get(token)).toBe('first');
    expect(reads).toBe(1);
  });

  it('reads an environment list once in a real wrapper beside a mocked module', () => {
    const token = new InjectionToken<string>('value');
    const providers = [{ provide: token, useValue: 'first' }];
    const group = makeEnvironmentProviders(providers);
    let reads = 0;
    Object.defineProperty(group, 'ɵproviders', {
      get: () => {
        reads += 1;
        return reads === 1 ? providers : [];
      },
    });

    TestBed.configureTestingModule({
      imports: [
        { ngModule: TargetModule, providers: [group] },
        MockModule(ImportedModule),
      ],
    });

    expect(ngMocks.get(token)).toBe('first');
    expect(reads).toBe(1);
  });

  it('refreshes an environment list hidden behind a proxy', async () => {
    const token = new InjectionToken<string>('value');
    const providers = [{ provide: token, useValue: 'first' }];
    const wrapper = new Proxy(makeEnvironmentProviders(providers), {
      getOwnPropertyDescriptor: (target, key) =>
        key === 'ɵproviders'
          ? undefined
          : Object.getOwnPropertyDescriptor(target, key),
    });
    @NgModule({ providers: [wrapper] })
    class EnvironmentModule {}

    const builder = MockBuilder().keep(EnvironmentModule);
    builder.build();
    providers[0] = { provide: token, useValue: 'second' };
    await builder;

    expect(ngMocks.get(token)).toBe('second');
  });

  it('refreshes a replaced entry inside a nested environment provider', async () => {
    @Component({
      selector: 'environment-page',
      standalone: false,
      template: '',
    })
    class PageComponent {}

    const token = new InjectionToken<{
      page: typeof PageComponent;
      enabled: boolean;
    }>('page');
    const providers = [
      {
        provide: token,
        useValue: { page: PageComponent, enabled: true },
      },
    ];
    const inner = makeEnvironmentProviders(providers);
    @NgModule({
      declarations: [PageComponent],
      providers: [makeEnvironmentProviders([inner])],
    })
    class EnvironmentModule {}

    const builder = MockBuilder()
      .keep(EnvironmentModule)
      .mock(PageComponent);
    builder.build();
    providers[0] = {
      provide: token,
      useValue: { page: PageComponent, enabled: false },
    };
    await builder;

    const value = ngMocks.get(token);
    expect(value.enabled).toBe(false);
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(providers[0].useValue.page).toBe(PageComponent);
  });

  it('updates dependencies in a reused environment provider', async () => {
    const token = new InjectionToken<string>('dependency value');
    const recipe = {
      provide: token,
      useFactory: (dependency: RootDependency) => dependency.read(),
      deps: [TargetService],
    };
    const source = {
      ngModule: TargetModule,
      providers: [makeEnvironmentProviders([recipe])],
    };
    MockBuilder(source).build();
    recipe.deps[0] = RootDependency;
    await MockBuilder(source);

    expect(
      isMockOf(ngMocks.get(RootDependency), RootDependency),
    ).toBe(true);
    expect(ngMocks.get(token)).toBeUndefined();
  });

  for (const wrapped of [false, true]) {
    describe(
      wrapped ? 'nested environment wrappers' : 'ordinary arrays',
      () => {
        it('mocks ModuleWithProviders through MockModule without real effects', async () => {
          const source: ModuleWithProviders<TargetModule> = {
            ngModule: TargetModule,
            providers: wrapped ? wrappedProviders : ordinaryProviders,
          };
          const mock = MockModule(source);

          await TestBed.configureTestingModule({
            imports: [mock],
          }).compileComponents();

          const service = ngMocks.get(TargetService);
          const factory = ngMocks.get(FACTORY);

          expect(isMockOf(service, TargetService)).toBe(true);
          expect(service.read()).toBeUndefined();
          expect(ngMocks.get(TargetService)).toBe(service);
          expect(factory).not.toBe(factoryValue);
          expect(Object.keys(factory)).toEqual([]);
          expect(ngMocks.get(FACTORY)).toBe(factory);
          expect(constructorCalls).toBe(0);
          expect(factoryCalls).toBe(0);
          expect(initializations).toEqual([]);
          expect(source.ngModule).toBe(TargetModule);
          expect(source.providers).toBe(
            wrapped ? wrappedProviders : ordinaryProviders,
          );
        });

        it('mocks ModuleWithProviders through MockBuilder without real effects', async () => {
          const source: ModuleWithProviders<TargetModule> = {
            ngModule: TargetModule,
            providers: wrapped ? wrappedProviders : ordinaryProviders,
          };

          await MockBuilder().mock(source);

          const service = ngMocks.get(TargetService);
          const factory = ngMocks.get(FACTORY);

          expect(isMockOf(service, TargetService)).toBe(true);
          expect(service.read()).toBeUndefined();
          expect(ngMocks.get(TargetService)).toBe(service);
          expect(factory).not.toBe(factoryValue);
          expect(Object.keys(factory)).toEqual([]);
          expect(ngMocks.get(FACTORY)).toBe(factory);
          expect(constructorCalls).toBe(0);
          expect(factoryCalls).toBe(0);
          expect(initializations).toEqual([]);
          expect(source.ngModule).toBe(TargetModule);
          expect(source.providers).toBe(
            wrapped ? wrappedProviders : ordinaryProviders,
          );
        });

        it('keeps ordered providers and initializes once with the explicit token mock', async () => {
          const source: ModuleWithProviders<TargetModule> = {
            ngModule: TargetModule,
            providers: wrapped ? wrappedProviders : ordinaryProviders,
          };
          const replacement = new Value('explicit mock');

          await MockBuilder(source).mock(CONFIG, replacement);

          const service = ngMocks.get(TargetService);
          const factory = ngMocks.get(FACTORY);
          const values = ngMocks.get(MULTI);

          expect(isMockOf(service, TargetService)).toBe(false);
          expect(service.read()).toBe('real service');
          expect(ngMocks.get(CONFIG)).toBe(replacement);
          expect(factory).toBe(factoryValue);
          expect(values).toEqual(['first', 'second', 'third']);
          expect(constructorCalls).toBe(1);
          expect(factoryCalls).toBe(1);
          expect(initializations.length).toBe(1);
          expect(initializations[0].service).toBe(service);
          expect(initializations[0].config).toBe(replacement);
          expect(initializations[0].factory).toBe(factoryValue);
          expect(initializations[0].multi).toBe(values);
          expect(ngMocks.get(TargetService)).toBe(service);
          expect(ngMocks.get(FACTORY)).toBe(factoryValue);
          expect(ngMocks.get(MULTI)).toBe(values);
          expect(constructorCalls).toBe(1);
          expect(factoryCalls).toBe(1);
          expect(initializations.length).toBe(1);
          expect(source.ngModule).toBe(TargetModule);
          expect(source.providers).toBe(
            wrapped ? wrappedProviders : ordinaryProviders,
          );
        });
      },
    );
  }
});
