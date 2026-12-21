import { InjectionToken, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const TOKEN = new InjectionToken<string>('defaults');
const UNUSED = new InjectionToken<string>('unused');

/**
 * A cached injector can retain an earlier default mock.
 * Check that changing an instantiated default rebuilds it and changing an unused one does not.
 * @see https://github.com/help-me-mom/ng-mocks/issues/15719
 */
describe('issue-15719:default mocks', () => {
  afterEach(() => {
    ngMocks.defaultMock(TOKEN);
    ngMocks.defaultMock(UNUSED);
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

  describe('faster:instantiated default', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('replaces an instantiated default after reset', async () => {
      const builder = MockBuilder().mock(TOKEN);
      ngMocks.defaultMock(TOKEN, () => 'first');
      const compiled = await builder;
      expect(ngMocks.get(TOKEN)).toBe('first');
      TestBed.resetTestingModule();

      expect((await builder) === compiled).toBe(true);
      expect(ngMocks.get(TOKEN)).toBe('first');
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.defaultMock(TOKEN);
      ngMocks.defaultMock(TOKEN, () => 'second');
      await builder;
      expect(ngMocks.get(TOKEN)).toBe('second');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(
        'ngMocks.faster has zero effect due to changes in testing module between runs',
      );
    });
  });

  describe('faster:unused default', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');

    it('reuses the injector after changing an unused default', async () => {
      let compilations = 0;
      const builder = MockBuilder()
        .mock(TOKEN)
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      ngMocks.defaultMock(TOKEN, () => 'current');
      await builder;
      const injector = ngMocks.get(Injector);
      expect(ngMocks.get(TOKEN)).toBe('current');
      TestBed.resetTestingModule();

      ngMocks.defaultMock(UNUSED, () => 'unused');
      await builder;
      expect(ngMocks.get(Injector) === injector).toBe(true);
      expect(ngMocks.get(TOKEN)).toBe('current');
      expect(compilations).toBe(1);
    });
  });
});
