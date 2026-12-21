import { Injectable, InjectionToken } from '@angular/core';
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
 * A provider factory can copy a partial or create a mock from a mutable source.
 * Check that reuse preserves the old instance until the partial or source changes.
 */
describe('ngMocks.faster:factory partials', () => {
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => {
    MockInstance(TargetService);
    ngMocks.autoSpy('reset');
  });

  describe('MockService partial', () => {
    ngMocks.faster();

    it('refreshes a partial copied by MockService in a provider factory', async () => {
      const shape = { read: () => 'first' };
      const builder = MockBuilder().provide({
        provide: TargetService,
        useFactory: () => MockService(TargetService, shape),
      });
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('first');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      shape.read = () => 'second';
      await builder;
      expect(ngMocks.get(TargetService).read()).toBe('second');
      expect(initial.read()).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('ngMocks.stub partial', () => {
    ngMocks.faster();

    it('refreshes a partial copied by ngMocks.stub in a provider factory', async () => {
      const shape = { read: () => 'first' };
      const builder = MockBuilder().provide({
        provide: TargetService,
        useFactory: () => {
          const service = MockService(TargetService);
          ngMocks.stub(service, shape);
          return service;
        },
      });
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.read()).toBe('first');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      shape.read = () => 'second';
      await builder;
      expect(ngMocks.get(TargetService).read()).toBe('second');
      expect(previous.read()).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('new source method', () => {
    ngMocks.faster();

    it('refreshes a factory mock when its source gains a method', async () => {
      const source: { refresh?: () => string } = {};
      const api = new InjectionToken<typeof source>('api');
      const builder = MockBuilder().provide({
        provide: api,
        useFactory: () => MockService<typeof source>(source),
      });
      await builder;
      const previous = ngMocks.get(api);
      expect(previous.refresh).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(api)).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      source.refresh = () => 'real';
      await builder;
      expect(ngMocks.get(api).refresh!()).toBeUndefined();
      expect(previous.refresh).toBeUndefined();
      expect(source.refresh()).toBe('real');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
