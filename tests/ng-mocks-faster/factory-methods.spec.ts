import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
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

/**
 * A customization can wrap a generated method or replace it with an explicit stub.
 * Check that only a method that still depends on the spy factory invalidates the module.
 */
describe('ngMocks.faster:factory methods', () => {
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => {
    MockInstance(TargetService);
    ngMocks.autoSpy('reset');
  });

  describe('returned method wrapper', () => {
    ngMocks.faster();

    it('refreshes a generated method wrapped by the service customization', async () => {
      MockInstance(TargetService, service => {
        const read = service.read;
        return { read: () => read() || 'fallback' };
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('in-place method wrapper', () => {
    ngMocks.faster();

    it('refreshes a generated method wrapped in place', async () => {
      MockInstance(TargetService, service => {
        const read = service.read;
        service.read = () => read() || 'fallback';
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('default parameter mutation', () => {
    ngMocks.faster();

    it('refreshes an in-place wrapper when a customization has a default parameter', async () => {
      MockInstance(TargetService, (service = new TargetService()) => {
        const read = service.read;
        service.read = () => read() || 'fallback';
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('default parameter return', () => {
    ngMocks.faster();

    it('refreshes a returned wrapper when a customization has a default parameter', async () => {
      MockInstance(TargetService, (service = new TargetService()) => {
        const read = service.read;
        return { read: () => read() || 'fallback' };
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('named method override', () => {
    ngMocks.faster();

    it('keeps a service when a named method override replaces its only spy', async () => {
      MockInstance(TargetService, 'read', () => 'fixed');
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fixed');
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService)).toBe(initial);
        expect(initial.read()).toBe('fixed');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('stubMember wrapper', () => {
    ngMocks.faster();

    it('updates a generated method wrapped with stubMember in a customization', async () => {
      MockInstance(TargetService, service => {
        const read = service.read;
        ngMocks.stubMember(
          service,
          'read',
          () => read() || 'fallback',
        );
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('external temporary spy', () => {
    ngMocks.faster();

    it('keeps the module when a temporary spy is created outside a provider', async () => {
      let compilations = 0;
      const builder = MockBuilder()
        .mock('count', 0)
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;
      expect(ngMocks.get('count')).toBe(0);
      ngMocks.autoSpy(() => () => 'temporary');
      try {
        expect(MockService(TargetService).read()).toBe('temporary');
      } finally {
        ngMocks.autoSpy('reset');
      }
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get('count')).toBe(0);
      expect(compilations).toBe(1);
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('precise service stub', () => {
    ngMocks.faster();

    it('applies a named stub to a precise service that does not expose its keys', async () => {
      const service = new Proxy(new TargetService(), {
        ownKeys: (): never => {
          throw new Error('Keys are private');
        },
      });
      MockInstance(TargetService, 'read', () => 'fixed');
      const builder = MockBuilder().mock(TargetService, service, {
        precise: true,
      });
      const compiled = await builder;
      // The module can be reused until the injector resolves the proxy.
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(ngMocks.get(TargetService) === service).toBe(true);
      expect(ngMocks.get(TargetService).read()).toBe('fixed');
      expect(console.warn).not.toHaveBeenCalled();

      // The cache cannot inspect the proxy, so the next run must rebuild with the same precise service.
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(false);
      expect(ngMocks.get(TargetService) === service).toBe(true);
      expect(ngMocks.get(TargetService).read()).toBe('fixed');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
