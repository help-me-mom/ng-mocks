import {
  forwardRef,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockProvider, ngMocks } from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

@Injectable()
class Service {}

@Injectable()
class Replacement {}

const ALIAS = new InjectionToken<Service>('alias');

/**
 * A forward reference in an override can resolve to a different provider on the next run.
 * Check that the same target permits reuse and a different target causes a rebuild.
 */
describe('MockBuilder:forwarded overrides:forwarded alias target', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('reuses a forwarded MockProvider alias until its target changes', async () => {
    let target = Service;
    const builder = MockBuilder()
      .provide(Service)
      .provide(Replacement)
      .provide(
        MockProvider(
          ALIAS,
          forwardRef(() => target),
          'useExisting',
        ),
      );
    await builder;
    const first = ngMocks.get(ALIAS);
    expect(first).toBe(ngMocks.get(Service));
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(ALIAS)).toBe(first);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    target = Replacement;
    await builder;
    expect(ngMocks.get(ALIAS)).toBe(ngMocks.get(Replacement));
    expect(ngMocks.get(ALIAS)).not.toBe(first);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('MockBuilder:forwarded overrides:forwarded class target', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('reuses a forwarded class with an unset factory until the class changes', async () => {
    let target = Service;
    const builder = MockBuilder().provide({
      provide: ALIAS,
      useFactory: undefined,
      useClass: forwardRef(() => target),
    });
    await builder;
    const first = ngMocks.get(ALIAS);
    expect(first instanceof Service).toBe(true);
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(ALIAS)).toBe(first);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    target = Replacement;
    await builder;
    expect(ngMocks.get(ALIAS) instanceof Replacement).toBe(true);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});
