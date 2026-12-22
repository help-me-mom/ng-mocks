/* eslint-disable no-console */

import { CommonModule } from '@angular/common';
import {
  importProvidersFrom,
  InjectionToken,
  NgModule,
  NgZone,
  provideZoneChangeDetection,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const warning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

// Supply the same default as the zoned test environment. TestBed must override it
// before the first injection, even when the runner already defaults to zoneless.
@NgModule({
  providers: [provideZoneChangeDetection()],
})
class ZoneModule {}

/**
 * An imported module can supply zoneless change detection alongside application providers.
 * The application providers still change the module and must invalidate faster reuse.
 * A zoneless setup after reset must reach the next injector even if TestBed rebuilds.
 */
describe('ngMocks.faster:late zoneless module', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('restores a provider replaced alongside change detection', async () => {
    const mode = new InjectionToken<string>('mode');
    const builder = MockBuilder().provide({
      provide: mode,
      useValue: 'base',
    });
    const first = await builder;
    // Runners with Zone.js emit NG0914 here. Count subsequent warnings separately.
    const group = importProvidersFrom({
      ngModule: CommonModule,
      providers: [
        provideZonelessChangeDetection(),
        { provide: mode, useValue: 'later' },
      ],
    });
    const warnings: string[][] = [];
    const warn = console.warn;
    try {
      console.warn = (...args: string[]) => {
        warnings.push(args);
      };
      TestBed.configureTestingModule({ providers: [group] });
      expect(ngMocks.get(mode)).toBe('later');
      expect(warnings).toEqual([]);

      TestBed.resetTestingModule();
      const second = await builder;
      expect(ngMocks.get(mode)).toBe('base');
      expect(second === first).toBe(false);
      TestBed.resetTestingModule();
      expect((await builder) === second).toBe(true);
      expect(warnings).toEqual([[warning]]);
    } finally {
      console.warn = warn;
    }
  });
});

describe('ngMocks.faster:zoneless setup after reset', () => {
  ngMocks.faster();
  // Some runners load Zone.js and emit NG0914.
  ngMocks.ignoreOnConsole('warn');

  it('reuses the module when only change detection is configured', async () => {
    const builder = MockBuilder().keep(ZoneModule);
    const first = await builder;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });

    expect((await builder) === first).toBe(true);
    expect(
      TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
    ).toBe(false);
    expect(console.warn).not.toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:zoneless setup before a provider override', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('keeps the scheduler when an override requires a fresh module', async () => {
    const mode = new InjectionToken<string>('mode');
    const builder = MockBuilder().keep(ZoneModule).provide({
      provide: mode,
      useValue: 'base',
    });
    const first = await builder;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
    TestBed.overrideProvider(mode, { useValue: 'next' });
    expect(console.warn).not.toHaveBeenCalledWith(warning);

    expect((await builder) === first).toBe(false);
    expect(ngMocks.get(mode)).toBe('next');
    expect(
      TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
    ).toBe(false);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:zoneless setup before a changed builder', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('keeps the scheduler when the builder changes a provider', async () => {
    const mode = new InjectionToken<string>('mode');
    const builder = MockBuilder().keep(ZoneModule).provide({
      provide: mode,
      useValue: 'base',
    });
    const first = await builder;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
    expect(console.warn).not.toHaveBeenCalledWith(warning);

    const next = await builder.provide({
      provide: mode,
      useValue: 'next',
    });
    expect(next === first).toBe(false);
    expect(ngMocks.get(mode)).toBe('next');
    expect(
      TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
    ).toBe(false);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:zoneless setup after injection', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('applies the new scheduler after the first injector was used', async () => {
    const mode = new InjectionToken<string>('mode');
    const builder = MockBuilder().provide({
      provide: mode,
      useValue: 'base',
    });
    const first = await builder;
    expect(ngMocks.get(mode)).toBe('base');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });

    expect((await builder) === first).toBe(true);
    expect(ngMocks.get(mode)).toBe('base');
    expect(
      TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
    ).toBe(false);
    expect(console.warn).not.toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:successive zoneless configurations', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('keeps the scheduler across an option change and a new provider', async () => {
    const extra = new InjectionToken<string>('extra');
    const builder = MockBuilder().keep(ZoneModule);
    const first = await builder;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
    // TestBed replaces options on each call but retains the earlier providers.
    TestBed.configureTestingModule({
      teardown: { destroyAfterEach: true },
    });
    TestBed.configureTestingModule({
      providers: [{ provide: extra, useValue: 'added' }],
    });
    expect(console.warn).not.toHaveBeenCalledWith(warning);

    expect((await builder) === first).toBe(false);
    expect(ngMocks.get(extra)).toBe('added');
    expect(
      TestBed.inject(NgZone).run(() => NgZone.isInAngularZone()),
    ).toBe(false);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});
