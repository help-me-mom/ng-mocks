import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

@Injectable()
class TargetService {
  public value = 'real';

  public read(): string {
    return this.value;
  }
}

/**
 * Flushing TestBed replaces the injector but preserves the compiled module.
 * Check that only a later change to the new instance's overrides causes a rebuild.
 */
describe('ngMocks.faster:flush overrides:partial after flush', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('copies the current partial after a flush without recompiling', async () => {
    let compilations = 0;
    const partial = { value: 'first' };
    const builder = MockBuilder()
      .mock(TargetService, partial)
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    const first = ngMocks.get(TargetService);
    expect(first.value).toBe('first');
    ngMocks.flushTestBed();

    partial.value = 'second';
    await builder;
    expect(ngMocks.get(TargetService).value).toBe('second');
    expect(first.value).toBe('first');
    expect(compilations).toBe(1);

    // A faster reset keeps the new injector alive. Its copied value still matters.
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    partial.value = 'third';
    await builder;
    expect(ngMocks.get(TargetService).value).toBe('third');
    expect(compilations).toBe(2);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:flush overrides:spy after flush', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('uses the current spy factory after a flush without recompiling', async () => {
    let compilations = 0;
    const builder = MockBuilder()
      .mock(TargetService)
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
    ngMocks.flushTestBed();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(TargetService).read()).toBe('custom');
      expect(compilations).toBe(1);
    } finally {
      ngMocks.autoSpy('reset');
    }

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
    expect(compilations).toBe(2);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});
