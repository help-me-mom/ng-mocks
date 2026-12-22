import { inject, Injectable, InjectionToken } from '@angular/core';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class SearchService {
  public search(): string {
    return 'real';
  }
}

const SEARCH = new InjectionToken<SearchService>('search', {
  providedIn: 'root',
  factory: () => inject(SearchService),
});

/**
 * Keeping a root token must run its real factory. Its injected service
 * follows the requested root policy even when the token is requested first.
 */
describe('MockBuilder:root token factory', () => {
  it('mocks the service consumed by the factory', async () => {
    await MockBuilder().keep(SEARCH).mock(NG_MOCKS_ROOT_PROVIDERS);

    const service = ngMocks.get(SEARCH);
    expect(isMockOf(service, SearchService)).toBe(true);
    expect(service.search()).toBeUndefined();
    expect(ngMocks.get(SEARCH)).toBe(service);
  });

  it('keeps an explicitly selected root service', async () => {
    await MockBuilder()
      .keep(SEARCH)
      .keep(SearchService)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    const service = ngMocks.get(SEARCH);
    expect(service.search()).toBe('real');
    expect(service).toBe(ngMocks.get(SearchService));
  });
});
