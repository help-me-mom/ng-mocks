import {
  InjectionToken,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockRender,
  MockService,
  ngMocks,
} from 'ng-mocks';

describe('auto-spy:zoneless', () => {
  // Some included runners load Zone.js, so explicit zoneless setup emits NG0914.
  ngMocks.ignoreOnConsole('warn');
  ngMocks.faster();
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  it('updates a generated setter wrapped by a zoneless input scheduler', async () => {
    const params = { value: 'initial' };
    const token = new InjectionToken<typeof params>('params');
    const writes: string[] = [];
    MockInstance(token, () => {
      const setter = MockService<(value: string) => void>(
        () => undefined,
      );
      ngMocks.stubMember(params, 'value', setter, 'set');
      return params;
    });
    const builder = MockBuilder().mock(token);
    await builder;
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });

    // Render first so the scheduler wraps the setter when the token is injected.
    const fixture = MockRender('{{ value }}', params);
    await fixture.whenStable();
    ngMocks.get(token).value = 'first';
    expect(params.value).toBe('initial');
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => (value: string) => writes.push(value));
    try {
      await builder;
      ngMocks.get(token).value = 'next';
      expect(writes).toEqual(['next']);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });
});
