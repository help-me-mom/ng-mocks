import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockRenderFactory,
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
 * A copied wrapper property can still point to the generated spy for a binding.
 * Check methods, getters and setters after replacing the spy factory.
 */
describe('ngMocks.faster:auto-spy:wrapper bindings', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('wrapper method', () => {
    ngMocks.faster();

    it('updates a generated method behind a wrapper without scheduled inputs', async () => {
      const params: { read: () => string; removed?: () => string } = {
        read: () => 'original',
        removed: () => 'removed',
      };
      const copy = { ...params };
      const token = new InjectionToken<typeof copy>('copy');
      MockInstance(token, () => {
        params.read = MockService<() => string>(() => 'real');
        return copy;
      });
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      const render = MockRenderFactory('', [], {
        valueKeys: ['read', 'removed'],
      });
      const fixture = render(params);
      ngMocks.stub(copy, fixture.componentInstance);
      // Both getters survive on the copy, but only one still has a source field.
      delete params.removed;
      const previous = ngMocks.get(token);
      const read = previous.read;
      expect(previous.removed).toBeUndefined();
      expect(read).toBe(params.read);
      expect(read()).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).read()).toBe('custom');
        expect(read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('copied wrapper getter', () => {
    ngMocks.faster();

    it('updates a generated getter behind a copied wrapper binding', async () => {
      const params = { label: 'real' };
      const copy = { ...params };
      const token = new InjectionToken<typeof copy>('getter');
      MockInstance(token, () => {
        ngMocks.stubMember(
          params,
          'label',
          MockService(TargetService).read,
          'get',
        );
        return copy;
      });
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      const fixture = MockRenderFactory('', [])(params);
      ngMocks.stub(copy, fixture.componentInstance);
      expect(ngMocks.get(token).label).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).label).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('copied wrapper setter', () => {
    ngMocks.faster();

    it('updates a generated setter behind a copied wrapper binding', async () => {
      const params = { label: 'real' };
      const copy = { ...params };
      const token = new InjectionToken<typeof copy>('setter');
      const writes: string[] = [];
      MockInstance(token, () => {
        ngMocks.stubMember(
          params,
          'label',
          MockService(TargetService).read,
          'set',
        );
        return copy;
      });
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      const fixture = MockRenderFactory('', [])(params);
      ngMocks.stub(copy, fixture.componentInstance);
      ngMocks.get(token).label = 'previous';
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => (value: string) => writes.push(value));
      try {
        await builder;
        ngMocks.get(token).label = 'current';
        expect(writes).toEqual(['current']);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
