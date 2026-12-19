import {
  forwardRef,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockProvider, ngMocks } from 'ng-mocks';

@Injectable()
class Service {}

@Injectable()
class Replacement {}

const ALIAS = new InjectionToken<Service>('alias');

describe('MockBuilder:forwarded overrides', () => {
  ngMocks.faster();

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
    TestBed.resetTestingModule();

    target = Replacement;
    await builder;
    expect(ngMocks.get(ALIAS)).toBe(ngMocks.get(Replacement));
    expect(ngMocks.get(ALIAS)).not.toBe(first);
  });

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
    TestBed.resetTestingModule();

    target = Replacement;
    await builder;
    expect(ngMocks.get(ALIAS) instanceof Replacement).toBe(true);
  });
});
