import {
  FactoryProvider,
  forwardRef,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

const FIRST = new InjectionToken<string>('first');

/**
 * With ngMocks.faster, reuse unchanged factories and refresh them when their configuration changes.
 * After each reset, check that only a change to the testing module triggers a warning.
 */
describe('ngMocks.faster:forwarded providers:unchanged multi factory', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses an unchanged forwarded multi factory after reset', async () => {
    const token = new InjectionToken<string[]>('multi');
    let calls = 0;
    const builder = MockBuilder().provide({
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => {
        calls += 1;
        return 'current';
      },
    });
    await builder;
    expect(ngMocks.get(token)).toEqual(['current']);
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(token)).toEqual(['current']);
    expect(calls).toBe(1);
  });
});

describe('ngMocks.faster:forwarded providers:resolved factory reuse', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses a resolved factory after Angular invokes it', async () => {
    let calls = 0;
    const builder = MockBuilder().provide({
      provide: forwardRef(() => FIRST),
      useFactory: () => {
        calls += 1;
        return 'current';
      },
    });
    await builder;
    expect(ngMocks.get(FIRST)).toBe('current');
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(FIRST)).toBe('current');
    expect(calls).toBe(1);
  });
});

describe('ngMocks.faster:forwarded providers:factory configuration changes', () => {
  ngMocks.faster();

  it('refreshes a factory when its own configuration changes', async () => {
    const warnings: string[][] = [];
    const warn = console.warn;
    try {
      console.warn = (...args: string[]) => {
        warnings.push(args);
      };
      let calls = 0;
      const recipe = {
        provide: FIRST,
        label: 'initial',
        useFactory(): string {
          calls += 1;
          // View Engine can invoke the factory without a receiver.
          return this ? this.label : 'unbound';
        },
      };
      const native = { ...recipe, label: 'current' };
      TestBed.configureTestingModule({ providers: [native] });
      const expected = ngMocks.get(FIRST);
      TestBed.resetTestingModule();
      calls = 0;

      const builder = MockBuilder().provide(recipe);
      await builder;
      expect(warnings).toEqual([[fasterWarning]]);
      const initial = ngMocks.get(FIRST);
      expect(initial).toBe(
        expected === 'current' ? 'initial' : expected,
      );
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(FIRST)).toBe(initial);
      expect(calls).toBe(1);
      expect(warnings).toEqual([[fasterWarning]]);
      TestBed.resetTestingModule();

      recipe.label = 'current';
      await builder;
      expect(ngMocks.get(FIRST)).toBe(expected);
      expect(calls).toBe(2);
      expect(warnings).toEqual([[fasterWarning], [fasterWarning]]);
      TestBed.resetTestingModule();

      const fresh = { ...recipe, label: 'initial' };
      await MockBuilder().provide(fresh);
      expect(ngMocks.get(FIRST)).toBe(initial);
      expect(calls).toBe(3);
    } finally {
      console.warn = warn;
    }
    // Switching from native TestBed to the builder and changing each recipe require separate rebuilds.
    expect(warnings).toEqual([
      [fasterWarning],
      [fasterWarning],
      [fasterWarning],
    ]);
  });
});

describe('ngMocks.faster:forwarded providers:symbol property changes', () => {
  ngMocks.faster();

  it('refreshes a forwarded factory when its symbol property changes', async () => {
    const warnings: string[][] = [];
    const warn = console.warn;
    try {
      console.warn = (...args: string[]) => {
        warnings.push(args);
      };
      const label = Symbol('label');
      let calls = 0;
      const recipe = {
        provide: forwardRef(() => FIRST),
        useFactory(): string {
          calls += 1;
          const field =
            this && Object.getOwnPropertyDescriptor(this, label);
          return field ? field.value : 'unbound';
        },
      };
      const native = Object.assign(
        { ...recipe },
        { [label]: 'current' },
      );
      TestBed.configureTestingModule({ providers: [native] });
      const expected = ngMocks.get(FIRST);
      TestBed.resetTestingModule();
      calls = 0;

      Object.assign(recipe, { [label]: 'initial' });
      const builder = MockBuilder().provide(recipe);
      await builder;
      expect(warnings).toEqual([[fasterWarning]]);
      const initial = ngMocks.get(FIRST);
      expect(initial).toBe(
        expected === 'current' ? 'initial' : expected,
      );
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(FIRST)).toBe(initial);
      expect(calls).toBe(1);
      expect(warnings).toEqual([[fasterWarning]]);
      TestBed.resetTestingModule();

      Object.assign(recipe, { [label]: 'current' });
      await builder;
      expect(ngMocks.get(FIRST)).toBe(expected);
      expect(calls).toBe(2);
    } finally {
      console.warn = warn;
    }
    // Switching from native TestBed to the builder and changing each recipe require separate rebuilds.
    expect(warnings).toEqual([[fasterWarning], [fasterWarning]]);
  });
});

describe('ngMocks.faster:forwarded providers:class recipe token forwarding', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes a class recipe when its token becomes a forward reference', async () => {
    let calls = 0;
    class Recipe {
      public provide: FactoryProvider['provide'] = FIRST;

      public useFactory(): string {
        calls += 1;
        return this && this.provide === FIRST
          ? 'direct'
          : 'forwarded';
      }
    }

    const recipe = new Recipe();
    const builder = MockBuilder().provide(recipe);
    await builder;
    const initial = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(FIRST)).toBe(initial);
    expect(calls).toBe(1);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    recipe.provide = forwardRef(() => FIRST);
    await builder;
    expect(ngMocks.get(FIRST)).toBe('forwarded');
    expect(calls).toBe(2);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:forwarded providers:object recipe token forwarding', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('reuses an unchanged factory and refreshes it when the same recipe starts forwarding its token', async () => {
    let calls = 0;
    const recipe: FactoryProvider = {
      provide: FIRST,
      useFactory(): string {
        calls += 1;
        // View Engine can invoke the factory without a receiver.
        return this && this.provide === FIRST
          ? 'direct'
          : 'forwarded';
      },
    };
    const builder = MockBuilder().provide(recipe);
    await builder;
    const initial = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(FIRST)).toBe(initial);
    expect(calls).toBe(1);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    recipe.provide = forwardRef(() => FIRST);
    await builder;
    expect(ngMocks.get(FIRST)).toBe('forwarded');
    expect(calls).toBe(2);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});
