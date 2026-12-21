import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockService,
  ngMocks,
} from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

@NgModule({})
class SupportModule {}

/**
 * A changed method can invalidate a previously mocked value.
 * Check which value changes require a rebuild and when a fresh injector is sufficient.
 */
describe('ngMocks.faster:mocked values:wrapped token method', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('updates a method wrapped by an injection token customization', async () => {
    const source = { nested: { read: () => 'real' } };
    const api = new InjectionToken<typeof source>('api');
    const builder = MockBuilder().mock({
      ngModule: SupportModule,
      providers: [{ provide: api, useValue: source }],
    });
    MockInstance(api, value => ({
      nested: { read: () => value!.nested.read() || 'fallback' },
    }));
    try {
      await builder;
      const first = ngMocks.get(api);
      expect(first.nested.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(api)).toBe(first);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(api).nested.read()).toBe('custom');
        expect(first.nested.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
    } finally {
      MockInstance(api);
    }
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:mocked values:flushed multi providers', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('discards factory snapshots on flush without duplicating multi providers', async () => {
    let compilations = 0;
    const source: { refresh?: () => string } = {};
    const api = new InjectionToken<typeof source>('api');
    const labels = new InjectionToken<string[]>('labels');
    const builder = MockBuilder()
      .provide({
        provide: api,
        useFactory: () => MockService<typeof source>(source),
      })
      .provide({ provide: labels, multi: true, useValue: 'once' })
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    const previous = ngMocks.get(api);
    expect(previous.refresh).toBeUndefined();
    ngMocks.flushTestBed();

    source.refresh = () => 'real';
    await builder;
    expect(ngMocks.get(api).refresh!()).toBeUndefined();
    expect(previous.refresh).toBeUndefined();
    expect(ngMocks.get(labels)).toEqual(['once']);
    expect(compilations).toBe(1);
  });
});

describe('ngMocks.faster:mocked values:fresh value injector', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reads the current value provider in a fresh injector without recompiling', async () => {
    let compilations = 0;
    const source: { refresh?: () => string } = {};
    const api = new InjectionToken<typeof source>('api');
    const builder = MockBuilder()
      .mock({
        ngModule: SupportModule,
        providers: [{ provide: api, useValue: source }],
      })
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    expect(ngMocks.get(api).refresh).toBeUndefined();
    ngMocks.flushTestBed();

    source.refresh = () => 'real';
    await builder;
    expect(ngMocks.get(api).refresh!()).toBeUndefined();
    expect(compilations).toBe(1);
  });
});

describe('ngMocks.faster:mocked values:removed callable method', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('removes a method that a callable service no longer exposes', async () => {
    const lookup: { (key: string): string; clear?: () => string } = (
      key: string,
    ) => key;
    lookup.clear = () => 'real';
    const api = new InjectionToken<{ lookup: typeof lookup }>('api');
    const builder = MockBuilder().mock({
      ngModule: SupportModule,
      providers: [{ provide: api, useValue: { lookup } }],
    });
    await builder;
    const previous = ngMocks.get(api).lookup;
    expect(previous.clear!()).toBeUndefined();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(api).lookup).toBe(previous);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    delete lookup.clear;
    await builder;
    expect(ngMocks.get(api).lookup.clear).toBeUndefined();
    expect(previous.clear).toBeDefined();
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:mocked values:non-enumerable method', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes non-enumerable methods copied from the provider', async () => {
    const source: { refresh?: () => string } = {};
    const api = new InjectionToken<typeof source>('api');
    const builder = MockBuilder().mock({
      ngModule: SupportModule,
      providers: [{ provide: api, useValue: source }],
    });
    await builder;
    const previous = ngMocks.get(api);
    expect(previous.refresh).toBeUndefined();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(api)).toBe(previous);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    Object.defineProperty(source, 'refresh', { value: () => 'real' });
    await builder;
    expect(ngMocks.get(api).refresh!()).toBeUndefined();
    expect(previous.refresh).toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:mocked values:added value method', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes a value mock after its source gains a method', async () => {
    const source: { refresh?: () => string } = {};
    const api = new InjectionToken<typeof source>('api');
    const builder = MockBuilder().mock({
      ngModule: SupportModule,
      providers: [{ provide: api, useValue: source }],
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
    const current = ngMocks.get(api);
    expect(current).not.toBe(previous);
    expect(current.refresh!()).toBeUndefined();
    expect(previous.refresh).toBeUndefined();
    expect(source.refresh()).toBe('real');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:mocked values:shared nested callback', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('updates a shared callback when the nested value changes', async () => {
    const source = {
      actions: { clear: () => 'clear', reset: () => 'reset' },
    };
    const api = new InjectionToken<typeof source>('api');
    const builder = MockBuilder().mock({
      ngModule: SupportModule,
      providers: [{ provide: api, useValue: source }],
    });
    await builder;
    const previous = ngMocks.get(api).actions;
    expect(previous.clear).not.toBe(previous.reset);
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(api).actions).toBe(previous);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    source.actions.clear = source.actions.reset;
    await builder;
    const current = ngMocks.get(api).actions;
    expect(current.clear).toBe(current.reset);
    expect(current.clear()).toBeUndefined();
    expect(previous.clear).not.toBe(previous.reset);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});
