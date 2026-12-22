import { InjectionToken } from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

const RESULT = new InjectionToken<string>('result');
const factory = {
  provide: RESULT,
  deps: ['API_URL'],
  useFactory: (url: string) => url,
};

/**
 * A supplied factory can depend on a string token without a module provider.
 * The global mock supplies the default until a local registration replaces it.
 */
describe('ng-mocks-global-mock:string tokens', () => {
  beforeEach(() => {
    ngMocks.globalMock('API_URL');
    ngMocks.defaultMock('API_URL', () => '/test');
  });
  afterEach(() => {
    ngMocks.globalWipe('API_URL');
  });

  it('uses the global mock for a string dependency of a supplied factory', async () => {
    await MockBuilder().provide(factory);

    expect(ngMocks.get(RESULT)).toBe('/test');
  });

  it('respects a local provider for the same string', async () => {
    await MockBuilder()
      .provide(factory)
      .provide({ provide: 'API_URL', useValue: '/local' });

    expect(ngMocks.get(RESULT)).toBe('/local');
  });
});
