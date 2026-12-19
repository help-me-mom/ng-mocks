import { Injectable } from '@angular/core';

import { getMockedNgDefOf, MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class Service {
  public name = 'real';
}

describe('getMockedNgDefOf:provider', () => {
  it('does not return a service provider as a mock class', async () => {
    await MockBuilder().mock(Service, { name: 'mock' });
    expect(() => getMockedNgDefOf(Service)).toThrow(
      new Error(`There is no mock for ${Service.name}`),
    );
    expect(ngMocks.get(Service).name).toBe('mock');
  });
});
