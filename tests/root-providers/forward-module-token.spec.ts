import {
  forwardRef,
  Inject,
  Injectable,
  InjectionToken,
  NgModule,
  Optional,
} from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

const API = new InjectionToken<string>('api', {
  providedIn: forwardRef(() => FeatureModule),
  factory: () => 'real',
});
const RESULT = new InjectionToken<string>('result');

@NgModule({})
class FeatureModule {}

@Injectable()
class Consumer {
  public constructor(
    @Optional() @Inject(API) public readonly api: string | null,
  ) {}
}

/**
 * The provider can refer to a feature module before its class declaration.
 * Its factory stays real for both constructor and factory dependencies when the module is kept.
 */
describe('MockBuilder:forwarded module token', () => {
  it('resolves the forwarded owner of a constructor dependency', async () => {
    await MockBuilder(FeatureModule).provide(Consumer);
    expect(ngMocks.get(Consumer).api).toBe('real');
  });

  it('resolves the forwarded owner of a factory dependency', async () => {
    await MockBuilder(FeatureModule).provide({
      provide: RESULT,
      deps: [[new Optional(), API]],
      useFactory: (api: string | null) => api,
    });
    expect(ngMocks.get(RESULT)).toBe('real');
  });
});
