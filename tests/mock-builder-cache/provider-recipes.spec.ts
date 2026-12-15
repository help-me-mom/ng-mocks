import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';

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

describe('MockBuilder:provider recipes', () => {
  beforeEach(() => {
    constructed = 0;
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
