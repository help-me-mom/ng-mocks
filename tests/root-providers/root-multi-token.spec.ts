import {
  Component,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

const PLUGINS = new InjectionToken<string[]>('plugins');
const SEARCH = new InjectionToken<string[]>('search', {
  providedIn: 'root',
  factory: () => inject(PLUGINS),
});

@NgModule({
  providers: [{ provide: PLUGINS, useValue: 'real', multi: true }],
})
class PluginModule {}

@Injectable({ providedIn: 'root' })
class SearchService {
  public readonly plugins = inject(PLUGINS);
}

@Component({
  selector: 'search-plugin-host',
  standalone: true,
  template: '',
})
class Host {
  public readonly service = inject(SearchService);
  public readonly results = inject(SEARCH);
}

/**
 * Angular registers root factories lazily. Their omitted multi dependency
 * must have the same mock whether the test or a component requests it first.
 */
describe('MockBuilder:root multi dependency', () => {
  it('creates a kept root service before the component', async () => {
    await MockBuilder(Host, PluginModule)
      .keep(SearchService)
      .keep(SEARCH);

    const service = ngMocks.get(SearchService);
    expect(service.plugins).toEqual([]);
    expect(
      TestBed.createComponent(Host).componentInstance.service,
    ).toBe(service);
  });

  it('runs a kept root token factory before the component', async () => {
    await MockBuilder(Host, PluginModule)
      .keep(SearchService)
      .keep(SEARCH);

    const results = ngMocks.get(SEARCH);
    expect(results).toEqual([]);
    expect(
      TestBed.createComponent(Host).componentInstance.results,
    ).toBe(results);
  });

  it('runs a globally kept root factory before the component', async () => {
    ngMocks.globalKeep(SEARCH);
    try {
      await MockBuilder(Host, PluginModule).mock(
        NG_MOCKS_ROOT_PROVIDERS,
      );

      const results = ngMocks.get(SEARCH);
      expect(results).toEqual([]);
      expect(
        TestBed.createComponent(Host).componentInstance.results,
      ).toBe(results);
    } finally {
      ngMocks.globalWipe(SEARCH);
    }
  });

  it('creates a globally kept root service before the component', async () => {
    ngMocks.globalKeep(SearchService);
    try {
      await MockBuilder(Host, PluginModule).mock(
        NG_MOCKS_ROOT_PROVIDERS,
      );

      const service = ngMocks.get(SearchService);
      expect(service.plugins).toEqual([]);
      expect(
        TestBed.createComponent(Host).componentInstance.service,
      ).toBe(service);
    } finally {
      ngMocks.globalWipe(SearchService);
    }
  });

  it('resolves an omitted multi dependency of a kept token when root providers are mocked', async () => {
    await MockBuilder(Host, PluginModule)
      .keep(SEARCH)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    const results = ngMocks.get(SEARCH);
    expect(results).toEqual([]);
    expect(
      TestBed.createComponent(Host).componentInstance.results,
    ).toBe(results);
  });

  it('reuses the multi dependency when the component requests it first', async () => {
    await MockBuilder(Host, PluginModule)
      .keep(SearchService)
      .keep(SEARCH);

    const host = TestBed.createComponent(Host).componentInstance;
    expect(host.service.plugins).toEqual([]);
    expect(host.results).toBe(host.service.plugins);
    expect(ngMocks.get(SEARCH)).toBe(host.results);
    expect(ngMocks.get(SearchService)).toBe(host.service);
  });

  it('respects an explicit multi provider in both root factories', async () => {
    await MockBuilder(Host, PluginModule)
      .keep(SearchService)
      .keep(SEARCH)
      .provide({ provide: PLUGINS, multi: true, useValue: 'local' });

    expect(ngMocks.get(SearchService).plugins).toEqual(['local']);
    expect(ngMocks.get(SEARCH)).toEqual(['local']);
  });
});
