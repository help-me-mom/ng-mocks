import {
  forwardRef,
  Injectable,
  InjectionToken,
  Optional,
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

const TARGET = new InjectionToken<FirstService | SecondService>(
  'target',
);

describe('MockBuilder:forwarded provider dependencies', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('resolves a forwarded factory dependency on the first build', async () => {
    let current = FirstService;
    const recipe = {
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [forwardRef(() => current)],
    };
    current = SecondService;
    await MockBuilder().provide(recipe);

    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves a forwarded factory dependency after a prior build', async () => {
    let current = FirstService;
    const recipe = {
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [forwardRef(() => current)],
    };
    MockBuilder().provide(recipe).build();
    current = SecondService;
    await MockBuilder().provide(recipe);

    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves the current dependency inside injection flags', async () => {
    let current = FirstService;
    const builder = MockBuilder().provide({
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [[new Optional(), forwardRef(() => current)]],
    });
    builder.build();
    current = SecondService;
    await builder;

    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });
});
