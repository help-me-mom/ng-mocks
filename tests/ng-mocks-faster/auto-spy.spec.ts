import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockProvider,
  MockService,
  ngMocks,
} from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

@Injectable()
class TargetService {
  public read(): string {
    return 'original';
  }
}

const API = new InjectionToken<{ nested: TargetService }>('api');

@NgModule({
  providers: [
    { provide: API, useValue: { nested: new TargetService() } },
  ],
})
class TargetModule {}

/**
 * Only instantiated mocks that use the previous spy factory need a new testing module.
 * Check both factory changes and reuse before the first injection.
 */
describe('ngMocks.faster:auto-spy', () => {
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('one-shot factory', () => {
    ngMocks.faster();

    it('records a one-shot factory even when it restores the previous one', async () => {
      const builder = MockBuilder().mock(TargetService);
      const compiled = await builder;
      // The first injection consumes the one-shot factory.
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);

      ngMocks.autoSpy(() => {
        ngMocks.autoSpy('reset');
        return () => 'once';
      });
      expect(ngMocks.get(TargetService).read()).toBe('once');
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      expect((await builder) === compiled).toBe(false);
      expect(ngMocks.get(TargetService).read()).toBeUndefined();
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('mocked value provider', () => {
    ngMocks.faster();

    it('updates methods inside a mocked value provider', async () => {
      const builder = MockBuilder().mock(TargetModule);
      const compiled = await builder;
      expect(ngMocks.get(API).nested.read()).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(API).nested.read()).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('token callback', () => {
    ngMocks.faster();

    it('tracks a mock returned by a token callback', async () => {
      const token = new InjectionToken<TargetService>('service');
      const builder = MockBuilder().mock(token);
      MockInstance(token, () => MockService(TargetService));
      try {
        const compiled = await builder;
        expect(ngMocks.get(token).read()).toBeUndefined();
        TestBed.resetTestingModule();
        expect((await builder) === compiled).toBe(true);
        expect(console.warn).not.toHaveBeenCalled();
        TestBed.resetTestingModule();

        ngMocks.autoSpy(() => () => 'custom');
        try {
          await builder;
          expect(ngMocks.get(token).read()).toBe('custom');
        } finally {
          ngMocks.autoSpy('reset');
        }
      } finally {
        MockInstance(token);
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('two provider factories', () => {
    ngMocks.faster();

    it('tracks two providers that mock the same class at different times', async () => {
      const first = new InjectionToken<TargetService>('first');
      const second = new InjectionToken<TargetService>('second');
      const builder = MockBuilder().provide([
        { ...MockProvider(TargetService), provide: first },
        { ...MockProvider(TargetService), provide: second },
      ]);
      const compiled = await builder;
      expect(ngMocks.get(first).read()).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);

      ngMocks.autoSpy(() => () => 'temporary');
      try {
        expect(ngMocks.get(second).read()).toBe('temporary');
      } finally {
        ngMocks.autoSpy('reset');
      }

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(first).read()).toBeUndefined();
      expect(ngMocks.get(second).read()).toBeUndefined();
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('primitive value', () => {
    ngMocks.faster();

    it('keeps a module that only supplied a primitive value', async () => {
      let compilations = 0;
      const builder = MockBuilder()
        .mock('count', 0)
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;
      expect(ngMocks.get('count')).toBe(0);
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get('count')).toBe(0);
        expect(compilations).toBe(1);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('precise replacement', () => {
    ngMocks.faster();

    it('keeps a precise replacement without reading its getters', async () => {
      let compilations = 0;
      let reads = 0;
      const replacement = {
        get read() {
          reads += 1;
          return () => 'real';
        },
      };
      const builder = MockBuilder()
        .mock(TargetService, replacement, { precise: true })
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;
      expect(ngMocks.get(TargetService) === replacement).toBe(true);
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService) === replacement).toBe(true);
        expect(compilations).toBe(1);
        expect(reads).toBe(0);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('empty mock methods', () => {
    ngMocks.faster();

    it('uses the new spy factory after creating a mock with empty methods', async () => {
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(previous.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('temporary spy factory', () => {
    ngMocks.faster();

    it('discards spies created by a temporary factory after restoring the default', async () => {
      let compilations = 0;
      const builder = MockBuilder()
        .mock(TargetService)
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;

      // The provider first creates the mock when the service is requested.
      ngMocks.autoSpy(() => () => 'temporary');
      try {
        expect(ngMocks.get(TargetService).read()).toBe('temporary');
        TestBed.resetTestingModule();
        await builder;
        expect(compilations).toBe(1);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService).read()).toBeUndefined();
      expect(compilations).toBe(2);
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('before first injection', () => {
    ngMocks.faster();

    it('reuses the module when the factory changes before first injection', async () => {
      let compilations = 0;
      const builder = MockBuilder()
        .mock(TargetService)
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(TargetService);
        expect(current.read()).toBe('custom');
        TestBed.resetTestingModule();

        await builder;
        expect(ngMocks.get(TargetService)).toBe(current);
        expect(compilations).toBe(1);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });
});
