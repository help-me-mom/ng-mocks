import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const TOKEN = new InjectionToken<string>('defaults');

/**
 * The same builder can run again after a TestBed reset.
 * Check that it uses the new default for a token that was already injected.
 * @see https://github.com/help-me-mom/ng-mocks/issues/15719
 */
describe('issue-15719:default mocks', () => {
  afterEach(() => {
    ngMocks.defaultMock(TOKEN);
  });

  it('replaces an instantiated default after reset', async () => {
    const builder = MockBuilder().mock(TOKEN);
    ngMocks.defaultMock(TOKEN, () => 'first');
    await builder;
    expect(ngMocks.get(TOKEN)).toBe('first');
    TestBed.resetTestingModule();

    ngMocks.defaultMock(TOKEN);
    ngMocks.defaultMock(TOKEN, () => 'second');
    await builder;
    expect(ngMocks.get(TOKEN)).toBe('second');
  });
});
