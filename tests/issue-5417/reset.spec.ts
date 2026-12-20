import { Injectable } from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {
  public echo() {
    return 'real';
  }
}

declare module 'ng-mocks' {
  interface IMockBuilderExtended {
    customEcho(value: string): this;
  }
}

/**
 * Clearing cached mocks could also remove registered builder extensions.
 * Check that a new builder can still use the extension after reset.
 * @see https://github.com/help-me-mom/ng-mocks/issues/5417
 */
describe('issue-5417:reset', () => {
  beforeAll(() => {
    MockBuilder.extend('customEcho', (builder, [value]: [string]) => {
      builder.mock(TargetService, { echo: () => value });
    });
  });
  afterAll(() => MockBuilder.extend('customEcho'));

  it('keeps registered builder extensions when clearing the cache', async () => {
    ngMocks.reset();
    const builder = MockBuilder();
    expect(builder.customEcho('mock')).toBe(builder);
    await builder;
    expect(ngMocks.get(TargetService).echo()).toBe('mock');
  });
});
