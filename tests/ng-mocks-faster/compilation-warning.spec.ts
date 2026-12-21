/* eslint-disable no-console */

import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const warning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

/**
 * A rejected compilation leaves no module to reuse. Retrying the same
 * setup must not report a configuration change. A different provider
 * after a successful compilation must still rebuild and warn.
 */
describe('ngMocks.faster:compilation warning', () => {
  describe('retry', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');

    it('retries a failed compilation and reuses the successful result', async () => {
      let attempts = 0;
      const builder = MockBuilder().beforeCompileComponents(() => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error('retry');
        }
      });
      try {
        await builder;
        fail('expected the first compilation to fail');
      } catch (error) {
        expect((error as Error).message).toBe('retry');
      }

      TestBed.resetTestingModule();
      await builder;
      TestBed.resetTestingModule();
      await builder;
      expect(attempts).toBe(2);
    });
  });

  describe('native configuration', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('warns when replacing a module configured directly on TestBed', async () => {
      const token = new InjectionToken<string>('mode');
      TestBed.configureTestingModule({
        providers: [{ provide: token, useValue: 'native' }],
      });
      expect(ngMocks.get(token)).toBe('native');
      TestBed.resetTestingModule();

      await MockBuilder().provide({
        provide: token,
        useValue: 'builder',
      });
      expect(ngMocks.get(token)).toBe('builder');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(warning);
    });
  });

  describe('prepared metadata', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('still warns if the new configuration was built before compilation', async () => {
      const token = new InjectionToken<string>('theme');
      await MockBuilder().provide({
        provide: token,
        useValue: 'light',
      });
      expect(ngMocks.get(token)).toBe('light');
      TestBed.resetTestingModule();

      const next = MockBuilder().provide({
        provide: token,
        useValue: 'dark',
      });
      next.build();
      await next;
      expect(ngMocks.get(token)).toBe('dark');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(warning);
    });
  });

  describe('changed provider', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('warns when a different value prevents reuse', async () => {
      const token = new InjectionToken<string>('label');
      await MockBuilder().provide({
        provide: token,
        useValue: 'first',
      });
      expect(ngMocks.get(token)).toBe('first');
      TestBed.resetTestingModule();

      await MockBuilder().provide({
        provide: token,
        useValue: 'second',
      });
      expect(ngMocks.get(token)).toBe('second');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(warning);
    });
  });
});
