import {
  importProvidersFrom,
  Inject,
  Injectable,
  InjectionToken,
  NgModule,
  Optional,
} from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

@NgModule({})
class FeatureModule {}

const API = new InjectionToken<string>('api', {
  providedIn: FeatureModule,
  factory: () => 'real',
});
const RESULT = new InjectionToken<string>('result');

@Injectable()
class Consumer {
  public constructor(
    @Optional() @Inject(API) public readonly api: string | null,
  ) {}
}

/**
 * A module installed through importProvidersFrom owns its scoped providers.
 * Optional injection should follow the same mocking policy as a required lookup.
 */
describe('MockBuilder:module dependencies from environment providers', () => {
  it('mocks a required factory dependency', async () => {
    await MockBuilder()
      .provide(importProvidersFrom(FeatureModule))
      .provide({
        provide: RESULT,
        deps: [API],
        useFactory: (api: string) => api,
      });
    expect(ngMocks.get(RESULT)).toBeUndefined();
  });

  it('mocks an optional factory dependency from the same module', async () => {
    await MockBuilder()
      .provide(importProvidersFrom(FeatureModule))
      .provide({
        provide: RESULT,
        deps: [[new Optional(), API]],
        useFactory: (api: string | null) => api,
      });
    expect(ngMocks.get(RESULT)).toBeUndefined();
  });

  it('mocks an optional constructor dependency from the same module', async () => {
    await MockBuilder()
      .provide(importProvidersFrom(FeatureModule))
      .provide(Consumer);
    expect(ngMocks.get(Consumer).api).toBeUndefined();
  });

  it('keeps an explicitly selected factory available', async () => {
    await MockBuilder()
      .provide(importProvidersFrom(FeatureModule))
      .keep(API)
      .provide(Consumer);
    expect(ngMocks.get(Consumer).api).toBe('real');
  });
});
