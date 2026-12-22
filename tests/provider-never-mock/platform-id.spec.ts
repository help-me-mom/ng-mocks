import { isPlatformBrowser, isPlatformServer } from '@angular/common';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';

import {
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class PlatformCheck {
  public constructor(
    @Inject(PLATFORM_ID) public readonly id: object,
  ) {}
}

/**
 * Services can select browser or server code from Angular's platform ID.
 * Automatic dependency mocks must preserve the platform unless the test provides another ID.
 */
describe('provider-never-mock:platform ID', () => {
  it('preserves the browser ID when a service requests it', async () => {
    await MockBuilder().provide(PlatformCheck);
    expect(isPlatformBrowser(ngMocks.get(PlatformCheck).id)).toBe(
      true,
    );
  });

  it('keeps the platform separate from mocked root dependencies', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide(PlatformCheck);
    expect(isPlatformBrowser(ngMocks.get(PlatformCheck).id)).toBe(
      true,
    );
  });

  it('honors an explicit server platform for the test', async () => {
    await MockBuilder()
      .provide(PlatformCheck)
      .provide({ provide: PLATFORM_ID, useValue: 'server' });
    expect(isPlatformServer(ngMocks.get(PlatformCheck).id)).toBe(
      true,
    );
  });
});
