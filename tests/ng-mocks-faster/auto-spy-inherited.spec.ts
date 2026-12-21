import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockService,
  ngMocks,
} from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

class TargetService {
  public read(): string {
    return 'real';
  }
}

/**
 * A mock can inherit a spy from a prototype or collection.
 * Check that visible spies refresh and a shadowed spy does not invalidate the cache.
 */
describe('ngMocks.faster:auto-spy:inherited', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('inherited mock method', () => {
    ngMocks.faster();

    it('updates a method inherited from a mock returned by a token callback', async () => {
      const token = new InjectionToken<TargetService>('service');
      MockInstance(token, () => {
        const service: TargetService = Object.create(
          MockService(TargetService),
        );
        return service;
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).read()).toBe('custom');
        expect(previous.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('inherited symbol getter', () => {
    ngMocks.faster();

    it('updates an inherited symbol getter on a nested object without invoking it', async () => {
      const label = Symbol('label');
      class Label {
        public get [label](): string {
          return 'original';
        }
      }
      const token = new InjectionToken<{ service: Label }>('service');
      MockInstance(token, () => {
        const overrides: Partial<Label> = {};
        Object.defineProperty(overrides, label, {
          get: MockService(TargetService).read,
        });
        const parent = ngMocks.stub(new Label(), overrides);
        const service: Label = Object.create(parent);
        return { service };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.service[label]).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      let reads = 0;
      ngMocks.autoSpy(() => () => {
        reads += 1;
        return 'custom';
      });
      try {
        await builder;
        const current = ngMocks.get(token);
        expect(reads).toBe(0);
        expect(current.service[label]).toBe('custom');
        expect(reads).toBe(1);
        expect(previous.service[label]).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('base prototype stub', () => {
    ngMocks.faster();

    it('updates a stub on a base prototype through an unstubbed subclass', async () => {
      const token = new InjectionToken<{ service: TargetService }>(
        'service',
      );
      MockInstance(token, () => {
        class Base extends TargetService {}
        class Child extends Base {}
        ngMocks.stub(Base.prototype, 'read');
        return { service: new Child() };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.service.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).service.read()).toBe('custom');
        expect(previous.service.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('inherited mock map', () => {
    ngMocks.faster();

    it('reuses an inherited mock map until the spy factory changes', async () => {
      const token = new InjectionToken<Map<string, string>>('map');
      MockInstance(token, () => {
        // The child inherits mock methods without acquiring native map storage.
        const parent = MockService<Map<string, string>>(
          new Map<string, string>(),
        );
        const child: Map<string, string> = Object.create(parent);
        return child;
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.get('key')).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).get('key')).toBe('custom');
        expect(previous.get('key')).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('shadowed inherited spy', () => {
    ngMocks.faster();

    it('reuses an instance when its own method hides the inherited spy', async () => {
      const token = new InjectionToken<TargetService>('service');
      MockInstance(token, () => {
        const service: TargetService = Object.create(
          MockService(TargetService),
        );
        service.read = () => 'configured';
        return service;
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(token);
        expect(current).toBe(previous);
        expect(current.read()).toBe('configured');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });
});
