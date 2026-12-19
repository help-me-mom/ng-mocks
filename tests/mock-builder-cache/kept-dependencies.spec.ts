import {
  Injectable,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootDependency {}

@Injectable()
class TargetService {
  public constructor(public readonly dependency: RootDependency) {}
}

@Pipe({
  name: 'target',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
@Injectable()
class TargetPipe implements PipeTransform {
  public constructor(public readonly dependency: RootDependency) {}

  public transform(value: string): string {
    return value;
  }
}

const SERVICE = new InjectionToken<TargetService>('service');

@NgModule({
  providers: [
    {
      provide: SERVICE,
      useFactory: (dependency: RootDependency) =>
        new TargetService(dependency),
      deps: [RootDependency],
    },
  ],
})
class FactoryModule {}

describe('MockBuilder:kept module dependencies', () => {
  it('keeps the root dependency of a module factory', async () => {
    await MockBuilder(FactoryModule);

    const { dependency } = ngMocks.get(SERVICE);
    expect(dependency).toBe(ngMocks.get(RootDependency));
    expect(isMockOf(dependency, RootDependency)).toBe(false);
  });

  it('mocks dependencies of an explicitly targeted provider in a kept module', async () => {
    // A provider selected for testing follows the same policy as in provider-recipes.spec.ts.
    await MockBuilder(FactoryModule).keep(SERVICE);

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(true);
  });

  it('respects a targeted service used by another factory in the kept module', async () => {
    const config = new InjectionToken<{ service: TargetService }>(
      'config',
    );
    @NgModule({
      providers: [
        TargetService,
        {
          provide: config,
          useFactory: (service: TargetService) => ({ service }),
          deps: [TargetService],
        },
      ],
    })
    class ServiceModule {}

    await MockBuilder(ServiceModule).keep(TargetService);

    const { service } = ngMocks.get(config);
    expect(service).toBe(ngMocks.get(TargetService));
    expect(isMockOf(service.dependency, RootDependency)).toBe(true);
  });

  it('keeps explicit dependencies of a module class provider', async () => {
    @NgModule({
      providers: [
        {
          provide: SERVICE,
          useClass: TargetService,
          deps: [RootDependency],
        },
      ],
    })
    class ClassModule {}

    await MockBuilder(ClassModule);

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(false);
  });

  it('honors an explicit request to mock root dependencies', async () => {
    const builder = MockBuilder(FactoryModule);
    builder.build();
    await builder.mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(true);
  });

  it('uses the dependencies of the supplied factory after a kept module', async () => {
    await MockBuilder(FactoryModule).provide({
      provide: SERVICE,
      useFactory: (dependency: RootDependency) =>
        new TargetService(dependency),
      deps: [RootDependency],
    });

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(true);
  });

  it('respects a direct mock of a kept factory dependency', async () => {
    await MockBuilder(FactoryModule).mock(RootDependency);

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(true);
  });

  it('uses the constructor of a class supplied after a kept factory', async () => {
    await MockBuilder(FactoryModule).provide({
      provide: SERVICE,
      useClass: TargetService,
    });

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(true);
  });

  it('uses the constructor of a bare class supplied after a kept factory', async () => {
    @NgModule({
      providers: [
        {
          provide: TargetService,
          useFactory: () => new TargetService(new RootDependency()),
        },
      ],
    })
    class ServiceFactoryModule {}

    await MockBuilder(ServiceFactoryModule).provide(TargetService);

    expect(
      isMockOf(ngMocks.get(TargetService).dependency, RootDependency),
    ).toBe(true);
  });

  it('uses the supplied constructor when a pipe is provided as a service', async () => {
    @NgModule({
      providers: [
        {
          provide: TargetPipe,
          useFactory: () => new TargetPipe(new RootDependency()),
        },
      ],
    })
    class PipeFactoryModule {}

    await MockBuilder(PipeFactoryModule).provide(TargetPipe);
    const pipe = ngMocks.get(TargetPipe);
    expect(pipe.dependency).toBe(ngMocks.get(RootDependency));
    expect(isMockOf(pipe.dependency, RootDependency)).toBe(true);
  });

  it('ignores the pipe constructor when only a value is provided', async () => {
    const supplied = new TargetPipe(new RootDependency());
    await MockBuilder().provide({
      provide: TargetPipe,
      useValue: supplied,
    });
    expect(ngMocks.get(TargetPipe)).toBe(supplied);
    expect(
      isMockOf(ngMocks.get(RootDependency), RootDependency),
    ).toBe(false);
  });

  it('keeps the constructor of a declared pipe separate from its provider value', async () => {
    const supplied = new TargetPipe(new RootDependency());
    await MockBuilder(TargetPipe).provide({
      provide: TargetPipe,
      useValue: supplied,
    });
    expect(ngMocks.get(TargetPipe)).toBe(supplied);
    expect(
      isMockOf(ngMocks.get(RootDependency), RootDependency),
    ).toBe(true);
  });

  it('retains a pipe declared in a replacement module alongside a supplied value', async () => {
    const supplied = new TargetPipe(new RootDependency());
    @NgModule({})
    class OriginalModule {}
    @NgModule({ declarations: [TargetPipe], exports: [TargetPipe] })
    class PipeModule {}

    await MockBuilder()
      .replace(OriginalModule, PipeModule)
      .provide({ provide: TargetPipe, useValue: supplied })
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(TargetPipe)).toBe(supplied);
    expect(
      isMockOf(ngMocks.get(RootDependency), RootDependency),
    ).toBe(true);
  });

  it('keeps only the module dependencies of a mixed multi provider', async () => {
    @Injectable({ providedIn: 'root' })
    class OtherDependency {}

    const list = new InjectionToken<object[]>('list');
    @NgModule({
      providers: [
        {
          provide: list,
          multi: true,
          useFactory: (dependency: RootDependency) => dependency,
          deps: [RootDependency],
        },
      ],
    })
    class MultiFactoryModule {}

    await MockBuilder(MultiFactoryModule).provide({
      provide: list,
      multi: true,
      useFactory: (dependency: OtherDependency) => dependency,
      deps: [OtherDependency],
    });

    const values = ngMocks.get(list);
    expect(values.length).toBe(2);
    expect(values[0]).toBe(ngMocks.get(RootDependency));
    expect(values[1]).toBe(ngMocks.get(OtherDependency));
    expect(isMockOf(values[0], RootDependency)).toBe(false);
    expect(isMockOf(values[1], OtherDependency)).toBe(true);
  });

  it('distinguishes the constructors of two multi providers', async () => {
    @Injectable({ providedIn: 'root' })
    class OtherDependency {}

    @Injectable()
    class OtherService {
      public constructor(
        public readonly dependency: OtherDependency,
      ) {}
    }

    const list = new InjectionToken<
      Array<TargetService | OtherService>
    >('list');
    @NgModule({
      providers: [
        { provide: list, multi: true, useClass: TargetService },
      ],
    })
    class MultiClassModule {}

    await MockBuilder(MultiClassModule).provide({
      provide: list,
      multi: true,
      useClass: OtherService,
    });

    const values = ngMocks.get(list);
    expect(values.length).toBe(2);
    expect(values[0].dependency).toBe(ngMocks.get(RootDependency));
    expect(values[1].dependency).toBe(ngMocks.get(OtherDependency));
    expect(isMockOf(values[0].dependency, RootDependency)).toBe(
      false,
    );
    expect(isMockOf(values[1].dependency, OtherDependency)).toBe(
      true,
    );
  });

  it('keeps dependencies of providers added by a module import', async () => {
    @NgModule({})
    class FeatureModule {}

    @NgModule({
      imports: [
        {
          ngModule: FeatureModule,
          providers: [
            {
              provide: SERVICE,
              useFactory: (dependency: RootDependency) =>
                new TargetService(dependency),
              deps: [RootDependency],
            },
          ],
        },
      ],
    })
    class WrapperParentModule {}

    await MockBuilder(WrapperParentModule);

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(false);
  });

  it('keeps a dependency of a nested module factory', async () => {
    @NgModule({ imports: [FactoryModule] })
    class ParentModule {}

    await MockBuilder(ParentModule);

    expect(
      isMockOf(ngMocks.get(SERVICE).dependency, RootDependency),
    ).toBe(false);
  });
});
