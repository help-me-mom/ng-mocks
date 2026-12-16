import {
  forwardRef,
  Inject,
  Injectable,
  InjectionToken,
  Optional,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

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

  it('uses the same dependency for the cache and the generated root mock', () => {
    let reads = 0;
    let current = FirstService;
    const dependency = forwardRef(() => {
      reads += 1;
      return reads === 1 ? SecondService : current;
    });
    const builder = MockBuilder().provide({
      provide: TARGET,
      useFactory: (service: FirstService | SecondService) => service,
      deps: [[new Optional(), dependency]],
    });

    // A second read on the first build would mock the wrong root.
    const first = builder.build();
    expect(reads).toBe(1);
    current = SecondService;
    const second = builder.build();
    expect(reads).toBe(2);
    expect(second.providers![0]).toBe(first.providers![0]);
    // The generated root provider changes on a rebuild even if the caller reuses the factory.
    expect(first.providers![1]).toBeDefined();
    expect(second.providers![1]).toBe(first.providers![1]);

    TestBed.configureTestingModule(second);
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves a shared factory and constructor dependency once during setup', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return SecondService;
    });
    @Injectable()
    class Consumer {
      public constructor(
        @Inject(dependency) public readonly service: SecondService,
      ) {}
    }

    const metadata = MockBuilder()
      .provide(Consumer)
      .provide({
        provide: TARGET,
        useFactory: (service: SecondService) => service,
        deps: [dependency],
      })
      .build();

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    const service = ngMocks.get(Consumer).service;
    expect(ngMocks.get(TARGET)).toBe(service);
    expect(isMockOf(service, SecondService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('refreshes a forwarded constructor dependency when the provider class stays the same', () => {
    let current = FirstService;
    const dependency = forwardRef(() => current);
    @Injectable()
    class Consumer {
      public constructor(
        @Inject(dependency)
        public readonly service: FirstService | SecondService,
      ) {}
    }

    const builder = MockBuilder().provide(Consumer);
    const first = builder.build();
    const reused = builder.build();
    expect(reused.providers![0]).toBe(first.providers![0]);
    expect(first.providers![1]).toBeDefined();
    expect(reused.providers![1]).toBe(first.providers![1]);
    current = SecondService;
    TestBed.configureTestingModule(builder.build());

    expect(
      isMockOf(ngMocks.get(Consumer).service, SecondService),
    ).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves a token shared by a class recipe and its alias once per build', () => {
    let reads = 0;
    let current = FirstService;
    const token = forwardRef(() => {
      reads += 1;
      return current;
    });
    const builder = MockBuilder()
      .provide({ provide: token, useClass: token })
      .provide({ provide: TARGET, useExisting: token });

    const first = builder.build();
    expect(reads).toBe(1);
    expect(builder.build().providers![0]).toBe(first.providers![0]);
    expect(reads).toBe(2);
    current = SecondService;
    const changed = builder.build();
    expect(reads).toBe(3);

    TestBed.configureTestingModule(changed);
    expect(ngMocks.get(TARGET)).toBe(ngMocks.get(SecondService));
    expect(constructions).toBe(1);
  });

  it('resolves a changed root alias once when replacing the cached module', () => {
    let reads = 0;
    let current = FirstService;
    const alias = forwardRef(() => {
      reads += 1;
      return current;
    });
    const builder = MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({ provide: TARGET, useExisting: alias });

    builder.build();
    expect(reads).toBe(1);
    current = SecondService;
    const metadata = builder.build();
    expect(reads).toBe(2);

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(TARGET)).toBe(ngMocks.get(SecondService));
    expect(isMockOf(ngMocks.get(TARGET), SecondService)).toBe(true);
    expect(constructions).toBe(0);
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
