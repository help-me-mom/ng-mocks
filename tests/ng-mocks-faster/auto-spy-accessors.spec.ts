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
 * Accessors can retain spies from a previous factory.
 * Check that rebuilding refreshes the spy without invoking the accessor during discovery.
 */
describe('ngMocks.faster:auto-spy:accessors', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('generated getter', () => {
    ngMocks.faster();

    it('updates a generated getter without calling it during setup', async () => {
      const token = new InjectionToken<{ label: string }>('getter');
      let calls = 0;
      MockInstance(token, () => {
        const value = { label: 'real' };
        ngMocks.stubMember(
          value,
          'label',
          MockService(TargetService).read,
          'get',
        );
        return value;
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.label).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => {
        calls += 1;
        return 'custom';
      });
      try {
        await builder;
        const current = ngMocks.get(token);
        expect(calls).toBe(0);
        expect(current.label).toBe('custom');
        expect(calls).toBe(1);
        expect(previous.label).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('nested setter', () => {
    ngMocks.faster();

    it('updates a generated setter on a nested object', async () => {
      const token = new InjectionToken<{ nested: { label: string } }>(
        'setter',
      );
      const writes: string[] = [];
      MockInstance(token, () => {
        const nested = { label: 'real' };
        ngMocks.stubMember(
          nested,
          'label',
          MockService(TargetService).read,
          'set',
        );
        return { nested };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => (value: string) => writes.push(value));
      try {
        await builder;
        const current = ngMocks.get(token);
        previous.nested.label = 'previous';
        current.nested.label = 'current';
        expect(writes).toEqual(['current']);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('stored accessor mock', () => {
    ngMocks.faster();

    it('updates a generated method stored in a mock accessor', async () => {
      const token = new InjectionToken<{ service: TargetService }>(
        'accessor',
      );
      MockInstance(token, () => {
        const value = { service: new TargetService() };
        ngMocks.stub(value, 'service', 'get');
        ngMocks.stub(value, 'service', 'set');
        value.service = MockService(TargetService);
        return value;
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.service.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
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

  describe('returned getter', () => {
    ngMocks.faster();

    it('updates the stored mock when the callback returns a generated getter', async () => {
      const token = new InjectionToken<() => TargetService>('getter');
      MockInstance(token, () => {
        const box = { service: new TargetService() };
        const getter = ngMocks.stub<() => TargetService>(
          box,
          'service',
          'get',
        );
        ngMocks.stub(box, 'service', 'set');
        box.service = MockService(TargetService);
        return getter;
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous().read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token)().read()).toBe('custom');
        expect(previous().read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('explicit getter method', () => {
    ngMocks.faster();

    it('updates a generated method attached to an explicit getter', async () => {
      const token = new InjectionToken<{ label: string }>('getter');
      let reads = 0;
      MockInstance(token, () => {
        const value = { label: 'real' };
        const getter = Object.assign(
          (): string => {
            reads += 1;
            return getter.read();
          },
          { read: MockService(TargetService).read },
        );
        ngMocks.stubMember(value, 'label', getter, 'get');
        return value;
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(reads).toBe(0);
      expect(previous.label).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(token);
        expect(reads).toBe(1);
        expect(current.label).toBe('custom');
        expect(previous.label).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
