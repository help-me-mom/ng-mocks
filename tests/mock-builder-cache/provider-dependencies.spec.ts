import { Injectable, InjectionToken, NgModule } from '@angular/core';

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
