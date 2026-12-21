import { InjectionToken } from '@angular/core';

import { MockBuilder, MockInstance, ngMocks } from 'ng-mocks';

const TOKEN = new InjectionToken<string>('scoped');

/**
 * A scoped token override must not leak into the next test.
 * Check that each injector receives its own value while both tests share one compilation.
 */
describe('ngMocks.faster:scoped instances', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');
  MockInstance.scope();

  let compilations = 0;
  const builder = MockBuilder()
    .mock(TOKEN)
    .beforeCompileComponents(() => {
      compilations += 1;
    });

  beforeEach(() => builder);

  // Either test can run first. The module survives, but each injector has its own override.
  it('applies the local value for one test', () => {
    MockInstance(TOKEN, () => 'first');

    expect(ngMocks.get(TOKEN)).toBe('first');
    expect(compilations).toBe(1);
  });

  it('applies a different value in another test', () => {
    MockInstance(TOKEN, () => 'second');

    expect(ngMocks.get(TOKEN)).toBe('second');
    expect(compilations).toBe(1);
  });
});
