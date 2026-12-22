import {
  Inject,
  Injectable,
  InjectionToken,
  NgModule,
  Optional,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  ngMocks,
  NG_MOCKS_ROOT_PROVIDERS,
} from 'ng-mocks';

@NgModule({})
class FeatureModule {}

const API = new InjectionToken<string>('api', {
  providedIn: FeatureModule,
  factory: () => 'real',
});
const RESULT = new InjectionToken<string>('result');

@Injectable({ providedIn: FeatureModule })
class FeatureService {}

@Injectable()
class Consumer {
  public constructor(
    @Optional() @Inject(API) public readonly api: string | null,
    @Optional()
    @Inject(FeatureService)
    public readonly service: FeatureService | null,
  ) {}
}

/**
 * A module-scoped provider is available only if Angular registers its module.
 * Optional dependencies must preserve that distinction in constructors and factory recipes.
 */
describe('MockBuilder:optional module providers', () => {
  it('leaves both dependencies absent in a native injector', () => {
    TestBed.configureTestingModule({ providers: [Consumer] });
    const instance = ngMocks.get(Consumer);
    expect(instance.api).toBeNull();
    expect(instance.service).toBeNull();
  });

  it('leaves both dependencies absent for a supplied class', async () => {
    await MockBuilder().provide(Consumer);
    const instance = ngMocks.get(Consumer);
    expect(instance.api).toBeNull();
    expect(instance.service).toBeNull();
  });

  it('leaves a factory dependency absent outside its module', async () => {
    await MockBuilder().provide({
      provide: RESULT,
      deps: [[new Optional(), API]],
      useFactory: (api: string | null) =>
        api === null ? 'absent' : 'present',
    });
    expect(ngMocks.get(RESULT)).toBe('absent');
  });

  it('does not activate a feature through an unused dependency', async () => {
    @NgModule({ imports: [FeatureModule] })
    class Extras {}

    await MockBuilder()
      .mock(Extras, { dependency: true })
      .provide(Consumer);
    const instance = ngMocks.get(Consumer);
    expect(instance.api).toBeNull();
    expect(instance.service).toBeNull();
  });

  it('distinguishes a mocked feature module from an absent module', async () => {
    await MockBuilder().mock(FeatureModule).provide(Consumer);
    const instance = ngMocks.get(Consumer);
    expect(instance.api).toBeUndefined();
    expect(instance.service).not.toBeNull();
    expect(instance.service).toBe(ngMocks.get(FeatureService));
  });

  it('resolves both dependencies with their kept module', async () => {
    await MockBuilder(FeatureModule).provide(Consumer);
    const instance = ngMocks.get(Consumer);
    expect(instance.api).toBe('real');
    expect(instance.service instanceof FeatureService).toBe(true);
  });

  it('resolves an optional factory token from the kept module', async () => {
    await MockBuilder(FeatureModule).provide({
      provide: RESULT,
      deps: [[new Optional(), new Inject(API)]],
      useFactory: (api: string | null) => api,
    });
    expect(ngMocks.get(RESULT)).toBe('real');
  });

  it('uses the kept factory result for a required dependency', async () => {
    await MockBuilder(FeatureModule).provide({
      provide: RESULT,
      deps: [API],
      useFactory: (api: string) => api,
    });
    expect(ngMocks.get(RESULT)).toBe('real');
  });

  it('keeps a module token when the test mocks root providers', async () => {
    await MockBuilder(FeatureModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: RESULT,
        deps: [API],
        useFactory: (api: string) => api,
      });
    expect(ngMocks.get(RESULT)).toBe('real');
    expect(ngMocks.get(API)).toBe('real');
  });

  it('uses the kept providers in an explicit class dependency list', async () => {
    await MockBuilder(FeatureModule).provide({
      provide: Consumer,
      useClass: Consumer,
      deps: [[new Optional(), API], FeatureService],
    });
    const consumer = ngMocks.get(Consumer);
    expect(consumer.api).toBe('real');
    expect(consumer.service instanceof FeatureService).toBe(true);
    expect(consumer.service).toBe(ngMocks.get(FeatureService));
  });

  it('uses the mock when the owner of the factory dependency is mocked', async () => {
    await MockBuilder()
      .mock(FeatureModule)
      .provide({
        provide: RESULT,
        deps: [[new Optional(), API]],
        useFactory: (api: string | null) => api,
      });
    expect(ngMocks.get(RESULT)).toBeUndefined();
  });
});
