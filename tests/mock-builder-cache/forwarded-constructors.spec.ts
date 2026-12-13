import { forwardRef } from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

describe('MockBuilder:forwarded constructor providers', () => {
  afterEach(ngMocks.reset);

  it('reuses the same constructor recipe with a forwarded token', () => {
    class Service {}
    const recipe = { provide: forwardRef(() => Service), deps: [] };
    const first = MockBuilder().provide(recipe).build();
    const second = MockBuilder().provide(recipe).build();

    expect(second.providers![0]).toBe(first.providers![0]);
  });

  it('distinguishes separate constructor recipes for the same forwarded token', () => {
    class Service {}
    const token = forwardRef(() => Service);
    const first = MockBuilder()
      .provide({ provide: token, deps: [] })
      .build();
    const second = MockBuilder()
      .provide({ provide: token, deps: [] })
      .build();

    expect(second.providers![0]).not.toBe(first.providers![0]);
  });
});
