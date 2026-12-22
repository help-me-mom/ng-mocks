import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockService, ngMocks } from 'ng-mocks';

/**
 * MockService replaces a data array with an empty array.
 * Edits to the unused rows should leave the cached service and injector intact.
 */
describe('ngMocks.faster:mocked array contents', () => {
  ngMocks.faster();

  it('reuses the automatic array mock when the source rows change', async () => {
    const source = { rows: [{ id: 1 }] };
    const api = new InjectionToken<typeof source>('api');
    const builder = MockBuilder().provide({
      provide: api,
      useFactory: () => MockService<typeof source>(source),
    });
    const first = await builder;
    const service = ngMocks.get(api);
    expect(service.rows).toEqual([]);

    TestBed.resetTestingModule();
    source.rows.push({ id: 2 });
    expect((await builder) === first).toBe(true);
    expect(ngMocks.get(api) === service).toBe(true);
    expect(service.rows).toEqual([]);
  });
});
