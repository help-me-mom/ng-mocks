import { Component, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'pending-override-owner',
  template: 'base',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class Owner {}

/**
 * TestBed can receive an override before the first module configuration.
 * A reset must discard it. Without a reset the first build must use it.
 */
describe('ngMocks.faster:pending override', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('clears an override before the first build', async () => {
    const mode = new InjectionToken<string>('mode');
    TestBed.overrideProvider(mode, { useValue: 'prior' });
    TestBed.resetTestingModule();

    const builder = MockBuilder().provide({
      provide: mode,
      useValue: 'base',
    });
    const first = await builder;
    expect(ngMocks.get(mode)).toBe('base');
    TestBed.resetTestingModule();
    expect((await builder) === first).toBe(true);
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('ngMocks.faster:pending component override', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('clears a template override before the first build', async () => {
    TestBed.overrideComponent(Owner, { set: { template: 'prior' } });
    TestBed.resetTestingModule();

    await MockBuilder(Owner);
    expect(ngMocks.formatText(MockRender(Owner))).toBe('base');
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('ngMocks.faster:override before compilation', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('keeps the active override until reset and then restores the builder provider', async () => {
    const mode = new InjectionToken<string>('mode');
    const builder = MockBuilder().provide({
      provide: mode,
      useValue: 'base',
    });
    TestBed.overrideProvider(mode, { useValue: 'prior' });
    const first = await builder;
    expect(ngMocks.get(mode)).toBe('prior');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    const second = await builder;
    expect(second === first).toBe(false);
    expect(ngMocks.get(mode)).toBe('base');
    TestBed.resetTestingModule();
    expect((await builder) === second).toBe(true);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      'ngMocks.faster has zero effect due to changes in testing module between runs',
    );
  });
});
