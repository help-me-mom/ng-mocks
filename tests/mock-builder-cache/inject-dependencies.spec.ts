import {
  forwardRef,
  Inject,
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

const TARGET = new InjectionToken<FirstService | SecondService>(
  'target',
);

describe('MockBuilder:Inject in provider dependencies', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('mocks the token inside Inject alongside optional flags', async () => {
    await MockBuilder().provide({
      provide: TARGET,
      useFactory: (service: SecondService) => service,
      deps: [[new Optional(), new Inject(SecondService)]],
    });

    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('uses the current token on the same Inject instance', async () => {
    const dependency = new Inject(FirstService);
    const builder = MockBuilder().provide({
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [[dependency]],
    });
    builder.build();
    dependency.token = SecondService;
    await builder;

    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('reads a dynamic Inject token once per build', () => {
    let reads = 0;
    let current = FirstService;
    const dependency = new Inject(FirstService);
    Object.defineProperty(dependency, 'token', {
      get: () => {
        reads += 1;
        return current;
      },
    });
    const builder = MockBuilder().provide({
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [[dependency]],
    });
    builder.build();
    expect(reads).toBe(1);

    current = SecondService;
    const metadata = builder.build();
    // Angular also reads the token when it creates the injector.
    expect(reads).toBe(2);
    TestBed.configureTestingModule(metadata);
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('follows a forwarded Inject token in a direct provider', async () => {
    let current = FirstService;
    const builder = MockBuilder().provide({
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [[new Inject(forwardRef(() => current))]],
    });
    builder.build();
    current = SecondService;
    await builder;

    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('follows a forwarded Inject token in a kept module factory', async () => {
    let current = FirstService;
    @NgModule({
      providers: [
        {
          provide: TARGET,
          useFactory: (service: FirstService | SecondService) =>
            service,
          deps: [[new Inject(forwardRef(() => current))]],
        },
      ],
    })
    class InjectDependencyModule {}

    const builder = MockBuilder()
      .mock(InjectDependencyModule)
      .keep(TARGET);
    builder.build();
    current = SecondService;
    await builder;

    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });
});
