import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const warning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

/**
 * A native registration before the first build survived the next reset.
 * A registration after a deferred reset was lost when the builder ran.
 * Keep each registration for the current setup only.
 */
describe('ngMocks.faster:configured provider override', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards the override on the next build after reset', async () => {
    const mode = new InjectionToken<string>('mode');
    const builder = MockBuilder().provide({
      provide: mode,
      useValue: 'base',
    });
    TestBed.configureTestingModule({
      providers: [{ provide: mode, useValue: 'configured' }],
    });
    TestBed.overrideProvider(mode, { useValue: 'prior' });
    const first = await builder;
    expect(ngMocks.get(mode)).toBe('prior');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    const second = await builder;
    expect(ngMocks.get(mode)).toBe('base');
    expect(second === first).toBe(false);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:provider override after reset', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('applies the new override when the same builder runs again', async () => {
    const mode = new InjectionToken<string>('mode');
    const builder = MockBuilder().provide({
      provide: mode,
      useValue: 'base',
    });
    const first = await builder;
    TestBed.resetTestingModule();
    TestBed.overrideProvider(mode, { useValue: 'next' });

    const second = await builder;
    expect(ngMocks.get(mode)).toBe('next');
    expect(second === first).toBe(false);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(mode)).toBe('base');
    expect(console.warn).toHaveBeenCalledTimes(2);
  });
});

describe('ngMocks.faster:provider before the first build', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards a native registration after reset', async () => {
    const extra = new InjectionToken<string>('extra');
    const builder = MockBuilder();
    TestBed.configureTestingModule({
      providers: [{ provide: extra, useValue: 'extra' }],
    });
    const first = await builder;
    expect(ngMocks.get(extra)).toBe('extra');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    const second = await builder;
    expect(ngMocks.findInstance(extra, undefined)).toBeUndefined();
    expect(second === first).toBe(false);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:provider registration after reset', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('keeps the new registration for the next build only', async () => {
    const extra = new InjectionToken<string>('extra');
    const builder = MockBuilder();
    const first = await builder;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: extra, useValue: 'extra' }],
    });

    const second = await builder;
    expect(ngMocks.get(extra)).toBe('extra');
    expect(second === first).toBe(false);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.findInstance(extra, undefined)).toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(2);
  });
});

describe('ngMocks.faster:provider override after reuse', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('keeps the reused module available to a later override', async () => {
    const mode = new InjectionToken<string>('mode');
    const extra = new InjectionToken<string>('extra');
    const builder = MockBuilder()
      .provide({ provide: mode, useValue: 'base' })
      .provide({ provide: extra, useValue: 'extra' });
    const first = await builder;
    TestBed.resetTestingModule();
    expect((await builder) === first).toBe(true);

    // Reuse already consumed the reset. This override still needs the other provider.
    TestBed.overrideProvider(mode, { useValue: 'later' });
    expect(ngMocks.get(mode)).toBe('later');
    expect(ngMocks.get(extra)).toBe('extra');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(mode)).toBe('base');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:provider getter after reset', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('leaves the provider getter to the normal TestBed configuration', async () => {
    const extra = new InjectionToken<string>('extra');
    let reads = 0;
    let value = 'first';
    const setup = {
      get providers() {
        reads += 1;
        return [{ provide: extra, useValue: value }];
      },
    };
    const builder = MockBuilder();
    TestBed.configureTestingModule(setup);
    const initialReads = reads;
    await builder;
    expect(ngMocks.get(extra)).toBe('first');
    TestBed.resetTestingModule();

    reads = 0;
    value = 'second';
    TestBed.configureTestingModule(setup);
    expect(reads).toBe(initialReads);
    expect(console.warn).not.toHaveBeenCalled();
    await builder;
    expect(ngMocks.get(extra)).toBe('second');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});
