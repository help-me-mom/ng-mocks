import { Inject, Injectable, InjectionToken } from '@angular/core';

import {
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

const PLATFORM_NAME = new InjectionToken<string>('platform name', {
  providedIn: 'platform',
  factory: () => 'shared',
});

@Injectable()
class Consumer {
  public constructor(
    @Inject(PLATFORM_NAME) public readonly name: string,
  ) {}
}

/**
 * The platform injector owns tokens configured with providedIn platform.
 * Mocking root dependencies must leave their factories and values available.
 */
describe('MockBuilder:platform token', () => {
  it('uses the platform factory from a constructor', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide(Consumer);
    expect(ngMocks.get(Consumer).name).toBe('shared');
  });

  it('allows an explicit mock to replace the token', async () => {
    await MockBuilder()
      .mock(PLATFORM_NAME, 'local')
      .provide(Consumer);
    expect(ngMocks.get(Consumer).name).toBe('local');
  });
});
