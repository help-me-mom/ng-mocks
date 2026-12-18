import {
  FactoryProvider,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
  Optional,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

let constructions = 0;

@Injectable({ providedIn: 'root' })
class FirstService {}

@Injectable({ providedIn: 'root' })
class SecondService {
  public constructor() {
    constructions++;
  }
}

@Injectable()
class Consumer {
  public constructor(public readonly service: FirstService) {}
}

@NgModule({})
class TargetModule {}

const TARGET = new InjectionToken<FirstService | SecondService>(
  'target',
);

describe('MockBuilder:cached provider dependencies', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('isolates an edit to the generated factory for a root dependency', async () => {
    const recipe = {
      provide: TARGET,
      useFactory: (service: SecondService) => service,
      deps: [SecondService],
    };
    const builder = MockBuilder().provide(recipe);
    // Global mocks can precede the supplied factory and its dependency.
    const providers = builder
      .build()
      .providers!.filter(entry => entry.provide === SecondService);
    expect(providers.length).toBe(1);
    const provider: FactoryProvider = providers[0];
    expect(builder.build().providers!.indexOf(provider)).not.toBe(-1);

    provider.useFactory = () => new SecondService();
    await MockBuilder().provide(recipe);

    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('mocks a changed dependency of a kept module factory', async () => {
    const recipe = {
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [FirstService],
    };
    @NgModule({ providers: [recipe] })
    class FactoryModule {}

    const builder = MockBuilder().mock(FactoryModule).keep(TARGET);
    builder.build();
    recipe.deps[0] = SecondService;
    await builder;
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('follows a forwarded dependency of a kept module factory', async () => {
    let current = FirstService;
    @NgModule({
      providers: [
        {
          provide: TARGET,
          useFactory: (service: FirstService | SecondService) =>
            service,
          deps: [forwardRef(() => current)],
        },
      ],
    })
    class ForwardedDependencyModule {}

    const builder = MockBuilder()
      .mock(ForwardedDependencyModule)
      .keep(TARGET);
    builder.build();
    current = SecondService;
    await builder;
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('discovers a changed dependency on the same recipe', async () => {
    const recipe = {
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [FirstService],
    };
    MockBuilder().provide(recipe).build();
    recipe.deps[0] = SecondService;
    await MockBuilder().provide(recipe);
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('discovers changed dependencies inside the same module wrapper', async () => {
    const recipe = {
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [FirstService],
    };
    const wrapped = { ngModule: TargetModule, providers: [recipe] };
    MockBuilder(wrapped).build();
    recipe.deps[0] = SecondService;
    await MockBuilder(wrapped);
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('reads the dependency getter once per build for a kept module factory', () => {
    let reads = 0;
    const recipe = {
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      get deps() {
        reads += 1;
        return reads === 1 ? [FirstService] : [SecondService];
      },
    };
    @NgModule({ providers: [recipe] })
    class GetterModule {}
    const builder = MockBuilder().mock(GetterModule).keep(TARGET);

    builder.build();
    expect(reads).toBe(1);
    const metadata = builder.build();
    expect(reads).toBe(2);

    TestBed.configureTestingModule(metadata);
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('uses the dependency selected by the wrapper getter for each build', () => {
    let reads = 0;
    const recipe = {
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      get deps() {
        reads += 1;
        return reads === 1 ? [FirstService] : [SecondService];
      },
    };
    const wrapped = { ngModule: TargetModule, providers: [recipe] };

    MockBuilder(wrapped).build();
    expect(reads).toBe(1);
    const metadata = MockBuilder(wrapped).build();
    expect(reads).toBe(2);

    TestBed.configureTestingModule(metadata);
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('shares a dependency slot between discovery and the wrapper cache', () => {
    let reads = 0;
    const deps = [FirstService];
    Object.defineProperty(deps, 0, {
      get: () => {
        reads += 1;
        return reads === 1 ? FirstService : SecondService;
      },
    });
    const recipe = {
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps,
    };
    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [recipe],
    });

    builder.build();
    expect(reads).toBe(1);
    const metadata = builder.build();
    expect(reads).toBe(2);
    // Keep the assertion library from inspecting the dependency getter.
    expect(builder.build().imports![0] === metadata.imports![0]).toBe(
      true,
    );
    expect(reads).toBe(3);

    TestBed.configureTestingModule(metadata);
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('shares a nested dependency slot with a supplied class during a rebuild', () => {
    let reads = 0;
    const dependency = [new Optional(), FirstService];
    Object.defineProperty(dependency, 1, {
      get: () => {
        reads += 1;
        return reads === 1 ? FirstService : SecondService;
      },
    });
    const builder = MockBuilder().provide({
      provide: Consumer,
      useClass: Consumer,
      deps: [dependency],
    });

    builder.build();
    expect(reads).toBe(1);
    const metadata = builder.build();
    expect(reads).toBe(2);

    TestBed.configureTestingModule(metadata);
    expect(
      isMockOf(ngMocks.get(Consumer).service, SecondService),
    ).toBe(true);
    expect(constructions).toBe(0);
  });

  it('reads the dependency getter of a supplied class once per build', () => {
    let reads = 0;
    const builder = MockBuilder().provide({
      provide: Consumer,
      useClass: Consumer,
      get deps() {
        reads += 1;
        return reads === 1 ? [FirstService] : [SecondService];
      },
    });

    builder.build();
    expect(reads).toBe(1);
    const metadata = builder.build();
    expect(reads).toBe(2);

    TestBed.configureTestingModule(metadata);
    expect(
      isMockOf(ngMocks.get(Consumer).service, SecondService),
    ).toBe(true);
    expect(constructions).toBe(0);
  });
});
