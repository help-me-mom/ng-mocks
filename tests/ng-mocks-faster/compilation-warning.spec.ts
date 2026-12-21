/* eslint-disable no-console */

import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockService,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class TargetService {
  public read(): string {
    return 'original';
  }
}

const warning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

/**
 * A rejected compilation leaves no module to reuse. Retrying the same
 * setup must not report a configuration change. A different provider
 * must rebuild and warn, even after a successful reuse. A per-test spy
 * installed with MockInstance can change without altering the module.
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

  describe('change after a failed compilation', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('warns when a different provider replaces the failed setup', async () => {
      const token = new InjectionToken<string>('mode');
      let attempts = 0;
      const builder = MockBuilder()
        .provide({ provide: token, useValue: 'first' })
        .beforeCompileComponents(() => {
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

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      await builder.provide({ provide: token, useValue: 'second' });
      expect(ngMocks.get(token)).toBe('second');
      expect(attempts).toBe(2);
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(warning);
    });
  });

  describe('per-test spy', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');
    MockInstance.scope();

    let compilations = 0;
    let read: TargetService['read'];
    const builder = MockBuilder()
      .mock(TargetService)
      .beforeCompileComponents(() => {
        compilations += 1;
      });

    beforeEach(() => {
      read = MockService(TargetService).read;
      MockInstance(TargetService, 'read', read);
      return builder;
    });

    it('calls the spy configured for this test', () => {
      ngMocks.get(TargetService).read();
      expect(read).toHaveBeenCalledTimes(1);
      expect(compilations).toBe(1);
    });

    it('uses a fresh spy without recompiling the module', () => {
      expect(ngMocks.get(TargetService).read).toBe(read);
      expect(read).not.toHaveBeenCalled();
      expect(compilations).toBe(1);
    });
  });

  describe('spy supplied to the builder', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('warns when the injector would return the previous spy', async () => {
      const partial = { read: MockService(TargetService).read };
      const builder = MockBuilder().mock(TargetService, partial);
      const compiled = await builder;
      const first = ngMocks.get(TargetService);
      expect(first.read).toBe(partial.read);
      TestBed.resetTestingModule();

      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      partial.read = MockService(TargetService).read;
      expect((await builder) === compiled).toBe(false);
      expect(ngMocks.get(TargetService).read).toBe(partial.read);
      expect(first.read).not.toBe(partial.read);
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(warning);
    });
  });

  describe('reuse before a change', () => {
    ngMocks.faster();
    let warnings: string[][];
    let warn: typeof console.warn;

    beforeEach(() => {
      warnings = [];
      warn = console.warn;
      console.warn = (...args: string[]) => {
        warnings.push(args);
      };
    });

    afterEach(() => {
      console.warn = warn;
    });

    it('warns for each changed module after a successful reuse', async () => {
      const token = new InjectionToken<string>('mode');
      let compilations = 0;
      const first = MockBuilder()
        .provide({ provide: token, useValue: 'first' })
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await first;
      expect(ngMocks.get(token)).toBe('first');
      TestBed.resetTestingModule();

      await first;
      expect(compilations).toBe(1);
      expect(warnings).toEqual([]);
      TestBed.resetTestingModule();

      const next = MockBuilder().provide({
        provide: token,
        useValue: 'second',
      });
      next.build();
      await next;
      expect(ngMocks.get(token)).toBe('second');
      expect(warnings).toEqual([[warning]]);
      TestBed.resetTestingModule();

      await first;
      expect(ngMocks.get(token)).toBe('first');
      expect(compilations).toBe(2);
      expect(warnings).toEqual([[warning], [warning]]);
    });
  });

  // Run in order. The first two tests share a module without calling the builder again.
  describe('shared beforeAll setup', () => {
    const token = new InjectionToken<string>('mode');
    let compilations = 0;

    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    beforeAll(() =>
      MockBuilder()
        .provide({ provide: token, useValue: 'shared' })
        .beforeCompileComponents(() => {
          compilations += 1;
        }),
    );

    it('uses the setup from beforeAll', () => {
      expect(ngMocks.get(token)).toBe('shared');
      expect(console.warn).not.toHaveBeenCalled();
    });

    it('uses the same setup in another test', () => {
      expect(ngMocks.get(token)).toBe('shared');
      expect(compilations).toBe(1);
      expect(console.warn).not.toHaveBeenCalled();
    });

    it('warns when a later test replaces the shared setup', async () => {
      TestBed.resetTestingModule();
      await MockBuilder().provide({
        provide: token,
        useValue: 'changed',
      });
      expect(ngMocks.get(token)).toBe('changed');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(warning);
    });
  });

  describe('change during the second test', () => {
    const token = new InjectionToken<string>('mode');
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    beforeAll(() =>
      MockBuilder().provide({ provide: token, useValue: 'shared' }),
    );

    it('reads the original provider', () => {
      expect(ngMocks.get(token)).toBe('shared');
      expect(console.warn).not.toHaveBeenCalled();
    });

    it('uses the shared module before replacing it', async () => {
      expect(ngMocks.get(token)).toBe('shared');
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      await MockBuilder().provide({
        provide: token,
        useValue: 'changed',
      });
      expect(ngMocks.get(token)).toBe('changed');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(warning);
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
