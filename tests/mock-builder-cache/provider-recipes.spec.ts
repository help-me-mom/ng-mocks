import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

let constructed = 0;

@Injectable({ providedIn: 'root' })
class RootDependency {
  public readonly instance = ++constructed;

  public name(): string {
    return 'dependency';
  }
}

const FACTORY = new InjectionToken<RootDependency>('factory');

@Injectable()
class TargetService {
  public constructor(public readonly dependency: RootDependency) {}

  public name(): string {
    return 'target';
  }
}

const SERVICE = new InjectionToken<TargetService>('service');

@NgModule({
  providers: [{ provide: SERVICE, useClass: TargetService }],
})
class ClassModule {}

@NgModule({})
class OriginalModule {}

const supplied = new TargetService(new RootDependency());

@NgModule({ providers: [{ provide: SERVICE, useValue: supplied }] })
class ValueModule {}

const factoryProvider = {
  provide: SERVICE,
  useFactory: (dependency: RootDependency) =>
    new TargetService(dependency),
  deps: [RootDependency],
};

@NgModule({ providers: [factoryProvider] })
class FactoryModule {}

describe('MockBuilder:provider recipes', () => {
  beforeEach(() => {
    constructed = 0;
  });

  it('resolves constructor dependencies of a directly kept root service', async () => {
    @Injectable({ providedIn: 'root' })
    class RootTarget {
      public constructor(
        public readonly dependency: RootDependency,
      ) {}
    }

    await MockBuilder().keep(RootTarget);

    const service = ngMocks.get(RootTarget);
    expect(isMockOf(service.dependency, RootDependency)).toBe(true);
    expect(constructed).toBe(0);
  });

  it('skips dependencies of a factory replaced by its parent module', async () => {
    @NgModule({
      imports: [FactoryModule],
      providers: [{ provide: SERVICE, useValue: supplied }],
    })
    class ParentModule {}

    await MockBuilder().mock(ParentModule).keep(SERVICE);

    expect(ngMocks.get(SERVICE)).toBe(supplied);
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(1);
  });

  it('resolves a nested wrapper after the bare sibling modules', async () => {
    @NgModule({})
    class WrappedModule {}

    @NgModule({
      imports: [
        {
          ngModule: WrappedModule,
          providers: [factoryProvider],
        },
        ValueModule,
      ],
    })
    class HostModule {}

    await MockBuilder().mock(HostModule).keep(SERVICE);

    const service = ngMocks.get(SERVICE);
    expect(service).not.toBe(supplied);
    expect(isMockOf(service.dependency, RootDependency)).toBe(true);
    expect(constructed).toBe(0);
  });

  it('mocks constructor dependencies of a supplied class', async () => {
    await MockBuilder().provide(TargetService);

    const service = ngMocks.get(TargetService);
    expect(service.name()).toBe('target');
    expect(isMockOf(service.dependency, RootDependency)).toBe(true);
    expect(constructed).toBe(0);
  });

  // Only Ivy constructs the token class when the recipe omits useClass.
  if ('ɵfac' in TargetService) {
    it('skips explicit constructor dependencies of a superseded wrapper', () => {
      let reads = 0;
      const wrapped = {
        ngModule: OriginalModule,
        providers: [
          {
            provide: TargetService,
            deps: [
              forwardRef(() => {
                reads += 1;
                return RootDependency;
              }),
            ],
          },
        ],
      };
      const winner = supplied;
      const builder = MockBuilder(wrapped).provide({
        provide: TargetService,
        useValue: winner,
      });
      const first = builder.build().imports![0];
      expect(reads).toBe(0);
      const metadata = builder.build();
      expect(metadata.imports![0]).toBe(first);
      expect(reads).toBe(0);
      TestBed.configureTestingModule(metadata);
      expect(ngMocks.get(TargetService)).toBe(winner);

      TestBed.resetTestingModule();
      reads = 0;
      MockBuilder(wrapped).build();
      expect(reads).toBe(1);
    });

    it('skips superseded dependencies of an undecorated constructor provider', () => {
      class PlainService {
        public constructor(
          public readonly dependency: RootDependency,
        ) {}
      }
      let reads = 0;
      const wrapped = {
        ngModule: OriginalModule,
        providers: [
          {
            provide: PlainService,
            deps: [
              forwardRef(() => {
                reads += 1;
                return RootDependency;
              }),
            ],
          },
        ],
      };
      const builder = MockBuilder(wrapped).provide({
        provide: PlainService,
        useValue: supplied,
      });
      const metadata = builder.build();
      expect(reads).toBe(0);
      TestBed.configureTestingModule(metadata);
      expect(ngMocks.get(PlainService)).toBe(supplied);
    });

    it('mocks inferred dependencies of a constructor provider', async () => {
      await MockBuilder().provide({ provide: TargetService });

      const service = ngMocks.get(TargetService);
      expect(service.name()).toBe('target');
      expect(isMockOf(service.dependency, RootDependency)).toBe(true);
      expect(constructed).toBe(0);
    });

    it('uses explicit dependencies of a constructor provider', async () => {
      const alternative = new RootDependency();
      await MockBuilder()
        .provide({ provide: FACTORY, useValue: alternative })
        .provide({ provide: TargetService, deps: [FACTORY] });

      expect(ngMocks.get(TargetService).dependency).toBe(alternative);
      expect(ngMocks.get(RootDependency).name()).toBe('dependency');
      expect(constructed).toBe(2);
    });
  }

  it('ignores the constructor of a class provided as a value', async () => {
    await MockBuilder().provide({
      provide: TargetService,
      useValue: supplied,
    });

    expect(ngMocks.get(TargetService)).toBe(supplied);
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(1);
  });

  it('mocks constructor dependencies of a supplied useClass recipe', async () => {
    await MockBuilder().provide({
      provide: SERVICE,
      useClass: TargetService,
    });

    const service = ngMocks.get(SERVICE);
    expect(service.name()).toBe('target');
    expect(isMockOf(service.dependency, RootDependency)).toBe(true);
    expect(constructed).toBe(0);
    expect(() => ngMocks.get(TargetService)).toThrow();
  });

  it('mocks dependencies of a kept useClass recipe in a mocked module', async () => {
    await MockBuilder().mock(ClassModule).keep(SERVICE);

    const service = ngMocks.get(SERVICE);
    expect(service.name()).toBe('target');
    expect(isMockOf(service.dependency, RootDependency)).toBe(true);
    expect(constructed).toBe(0);
  });

  it('uses the dependencies of the last imported factory', async () => {
    await MockBuilder()
      .keep(FactoryModule)
      .mock(ValueModule)
      .keep(SERVICE);

    const service = ngMocks.get(SERVICE);
    expect(service).not.toBe(supplied);
    expect(isMockOf(service.dependency, RootDependency)).toBe(true);
    expect(constructed).toBe(0);
  });

  it('skips the factory replaced by a kept module value', async () => {
    await MockBuilder()
      .mock(FactoryModule)
      .keep(ValueModule)
      .keep(SERVICE);

    expect(ngMocks.get(SERVICE)).toBe(supplied);
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(1);
  });

  it('skips the factory overridden by a replacement module', async () => {
    await MockBuilder()
      .mock(FactoryModule)
      .replace(OriginalModule, ValueModule)
      .keep(SERVICE);

    expect(ngMocks.get(SERVICE)).toBe(supplied);
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(1);
  });

  it('resolves an original import alongside its generated sibling', async () => {
    @NgModule({ imports: [FactoryModule] })
    class ReplacementParent {}

    // The exclusion changes the sibling. The replacement still imports the original factory.
    await MockBuilder()
      .mock(FactoryModule)
      .replace(OriginalModule, ReplacementParent)
      .exclude(SERVICE)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(true);
    expect(constructed).toBe(0);
  });

  it('mocks a constructor dependency of a replacement module', async () => {
    @NgModule({})
    class ConstructorReplacement {
      public constructor(
        public readonly dependency: RootDependency,
      ) {}
    }

    await MockBuilder()
      .replace(OriginalModule, ConstructorReplacement)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    const owner = ngMocks.get(ConstructorReplacement);
    expect(isMockOf(owner.dependency, RootDependency)).toBe(true);
    expect(owner.dependency).toBe(ngMocks.get(RootDependency));
    expect(constructed).toBe(0);
  });

  it('discovers a forwarded factory on a replacement module', async () => {
    @NgModule({ providers: [forwardRef(() => factoryProvider)] })
    class ReplacementModule {}

    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(true);
    expect(constructed).toBe(0);
  });

  it('mocks dependencies of the winning class under an explicit root policy', async () => {
    await MockBuilder()
      .mock(ValueModule)
      .keep(ClassModule)
      .keep(SERVICE)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    const service = ngMocks.get(SERVICE);
    expect(service).not.toBe(supplied);
    expect(isMockOf(service.dependency, RootDependency)).toBe(true);
    expect(constructed).toBe(0);
  });

  it('skips the dependencies of a class replaced by a value', async () => {
    const winner = new TargetService(new RootDependency());
    @NgModule({
      providers: [
        { provide: SERVICE, useClass: TargetService },
        { provide: SERVICE, useValue: winner },
      ],
    })
    class ReplacedClassModule {}

    await MockBuilder().mock(ReplacedClassModule).keep(SERVICE);

    expect(ngMocks.get(SERVICE)).toBe(winner);
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(2);
  });

  it('skips explicit dependencies of a replaced factory', async () => {
    const winner = new TargetService(new RootDependency());
    @NgModule({
      providers: [
        {
          provide: SERVICE,
          useFactory: (dependency: RootDependency) =>
            new TargetService(dependency),
          deps: [RootDependency],
        },
        { provide: SERVICE, useValue: winner },
      ],
    })
    class ReplacedFactoryModule {}

    await MockBuilder().mock(ReplacedFactoryModule).keep(SERVICE);

    expect(ngMocks.get(SERVICE)).toBe(winner);
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(2);
  });

  it('follows changes to a forwarded implementation on a reused builder', async () => {
    @Injectable()
    class InitialService {}
    let implementation: typeof InitialService | typeof TargetService =
      InitialService;
    const builder = MockBuilder().provide({
      provide: SERVICE,
      useClass: forwardRef(() => implementation),
    });

    const initial = builder.build();
    expect(builder.build().providers![0]).toBe(initial.providers![0]);
    implementation = TargetService;
    await builder;
    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(true);
    expect(constructed).toBe(0);
  });

  it('mocks dependencies of multiple implementations of one token', async () => {
    const services = new InjectionToken<TargetService[]>('services');
    @Injectable()
    class OtherService {
      public name(): string {
        return 'other';
      }
    }

    await MockBuilder().provide([
      { provide: services, useClass: TargetService, multi: true },
      { provide: services, useClass: OtherService, multi: true },
    ]);

    const values = ngMocks.get(services);
    expect(values[0].name()).toBe('target');
    expect(isMockOf(values[0].dependency, RootDependency)).toBe(true);
    expect(values[1].name()).toBe('other');
    expect(constructed).toBe(0);
  });

  it('keeps the dependencies of a kept module class recipe', async () => {
    await MockBuilder(ClassModule);

    const service = ngMocks.get(SERVICE);
    expect(service.dependency.name()).toBe('dependency');
    expect(constructed).toBe(1);
  });

  it('uses explicit class dependencies instead of constructor metadata', async () => {
    const alternative = new RootDependency();
    await MockBuilder()
      .provide({ provide: FACTORY, useValue: alternative })
      .provide({
        provide: SERVICE,
        useClass: TargetService,
        deps: [FACTORY],
      });

    expect(ngMocks.get(SERVICE).dependency).toBe(alternative);
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(2);
  });

  it('ignores the constructor of a class provided by a factory', async () => {
    const alternative = new RootDependency();
    await MockBuilder().provide({
      provide: TargetService,
      useFactory: () => new TargetService(alternative),
      deps: [],
    });

    expect(ngMocks.get(TargetService).dependency).toBe(alternative);
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(2);
  });

  it('respects explicit dependencies on the class token itself', async () => {
    const alternative = new RootDependency();
    await MockBuilder()
      .provide({ provide: FACTORY, useValue: alternative })
      .provide({
        provide: TargetService,
        useClass: TargetService,
        deps: [FACTORY],
      });

    expect(ngMocks.get(TargetService).dependency).toBe(alternative);
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(2);
  });

  it('keeps an explicit root behind a forwarded class recipe', async () => {
    await MockBuilder()
      .keep(RootDependency)
      .provide({
        provide: SERVICE,
        useClass: forwardRef(() => TargetService),
      });

    const service = ngMocks.get(SERVICE);
    expect(service.dependency).toBe(ngMocks.get(RootDependency));
    expect(service.dependency.name()).toBe('dependency');
    expect(constructed).toBe(1);
  });

  it('keeps the alias target under the default policy', async () => {
    await MockBuilder().provide({
      provide: FACTORY,
      useExisting: RootDependency,
    });

    expect(ngMocks.get(FACTORY).name()).toBe('dependency');
    expect(constructed).toBe(1);
  });

  it('does not provide the missing target of a root alias', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({ provide: FACTORY, useExisting: SERVICE });

    expect(() => ngMocks.get(FACTORY)).toThrow();
    expect(constructed).toBe(0);
  });

  it('mocks an alias target when all root providers are mocked', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({ provide: FACTORY, useExisting: RootDependency });

    const dependency = ngMocks.get(FACTORY);
    expect(isMockOf(dependency, RootDependency)).toBe(true);
    expect(dependency).toBe(ngMocks.get(RootDependency));
    expect(constructed).toBe(0);
  });
});
