import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockInstance, ngMocks } from 'ng-mocks';

const TOKEN = new InjectionToken<string>('customized');

@Injectable()
class TargetService {
  public value = 'real';
}

/**
 * A copied override can become stale when the original object changes.
 * Check that a new injector uses the current token and service overrides after reset.
 */
describe('MockBuilder:instance overrides', () => {
  MockInstance.scope();

  it('applies the current token customization after reset', async () => {
    const builder = MockBuilder().mock(TOKEN);
    MockInstance(TOKEN, () => 'first');
    await builder;
    expect(ngMocks.get(TOKEN)).toBe('first');
    TestBed.resetTestingModule();

    MockInstance(TOKEN, () => 'second');
    await builder;
    expect(ngMocks.get(TOKEN)).toBe('second');
  });

  it('copies the current service overrides after reset', async () => {
    const partial = { value: 'first' };
    const builder = MockBuilder().mock(TargetService, partial);
    await builder;
    const previous = ngMocks.get(TargetService);
    expect(previous.value).toBe('first');
    TestBed.resetTestingModule();

    partial.value = 'second';
    await builder;
    expect(ngMocks.get(TargetService).value).toBe('second');
    expect(previous.value).toBe('first');
  });
});
