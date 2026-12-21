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
  public label = 'real';

  public read(): string {
    return this.label;
  }
}

/**
 * A callback can capture a generated spy on a function or its result.
 * Check reuse with the original factory and refresh generated spies when the factory changes.
 */
describe('ngMocks.faster:auto-spy:callbacks', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('nested callback method', () => {
    ngMocks.faster();

    it('updates a generated method attached to a nested callback', async () => {
      const token = new InjectionToken<{
        action: (() => string) & { read: () => string };
      }>('action');
      MockInstance(token, () => ({
        action: Object.assign(() => 'called', {
          read: MockService(TargetService).read,
        }),
      }));
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      const previous = ngMocks.get(token);
      expect(previous.action.read()).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(token);
        expect(current.action()).toBe('called');
        expect(current.action.read()).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('one-shot attached spy', () => {
    ngMocks.faster();

    it('tracks a one-shot factory on a method attached to another spy', async () => {
      const token = new InjectionToken<
        (() => string) & { read: () => string }
      >('action');
      MockInstance(token, () => {
        const read = MockService(TargetService).read;
        const action = MockService<() => string>(() => 'real');
        return Object.assign(action, { read });
      });
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      // The factory has not run yet, so the module is still reusable.
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);

      ngMocks.autoSpy(() => {
        ngMocks.autoSpy('reset');
        return () => 'once';
      });
      const previous = ngMocks.get(token);
      expect(previous.read()).toBe('once');
      expect(previous()).toBeUndefined();
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      expect((await builder) === compiled).toBe(false);
      expect(ngMocks.get(token).read()).toBeUndefined();
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('unrelated callback prototype', () => {
    ngMocks.faster();

    it('keeps a callback with an unrelated prototype and a lazy getter', async () => {
      const token = new InjectionToken<{ action: () => string }>(
        'action',
      );
      let reads = 0;
      MockInstance(token, () => {
        const action = () => 'called';
        Object.defineProperty(action, 'prototype', {
          value: { read: MockService(TargetService).read },
        });
        Object.defineProperty(action, 'service', {
          get: () => {
            reads += 1;
            return MockService(TargetService);
          },
        });
        return { action };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(token);
        expect(current.action === previous.action).toBe(true);
        expect(current.action()).toBe('called');
        expect(reads).toBe(0);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('callable replacement', () => {
    ngMocks.faster();

    it('updates a generated callback used as a callable replacement', async () => {
      const token = new InjectionToken<() => string>('callback');
      MockInstance(token, () => {
        const callback = () => 'original';
        return ngMocks.stub(
          callback,
          MockService<typeof callback>(callback),
        );
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token)()).toBe('custom');
        expect(previous()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('callable partial', () => {
    ngMocks.faster();

    it('refreshes generated methods copied to a callable partial', async () => {
      const partial = Object.assign(() => 'called', {
        label: 'custom',
      });
      MockInstance(TargetService, () => partial);
      const builder = MockBuilder().mock(TargetService);
      const compiled = await builder;
      expect(ngMocks.get(TargetService).read()).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(TargetService);
        expect(typeof current).toBe('function');
        expect(current.read()).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('nested token mock', () => {
    ngMocks.faster();

    it('updates a generated mock returned inside a token value', async () => {
      const token = new InjectionToken<{ nested: TargetService }>(
        'service',
      );
      MockInstance(token, () => ({
        nested: MockService(TargetService),
      }));
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      expect(ngMocks.get(token).nested.read()).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).nested.read()).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
