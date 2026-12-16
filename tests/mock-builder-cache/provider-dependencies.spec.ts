import {
  FactoryProvider,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';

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
});
