import { Component, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const SOURCE = new InjectionToken<string>('source');
const PUBLIC_URL = new InjectionToken<string>('public-url');

@Component({
  standalone: true,
  template: '',
  providers: [{ provide: PUBLIC_URL, useExisting: SOURCE }],
})
class View {}

/**
 * Supplying the target of a component alias could hide a global mock of the alias.
 * The alias must use its mock while the target keeps the supplied value.
 * An implicit alias and an explicit keep must both resolve to the target.
 */
describe('ng-mocks-global-mock:shallow alias', () => {
  beforeEach(() => {
    ngMocks.defaultMock(PUBLIC_URL, () => 'mock');
  });
  afterEach(() => ngMocks.globalWipe(PUBLIC_URL));

  it('mocks the component alias without changing its supplied target', async () => {
    ngMocks.globalMock(PUBLIC_URL);
    await MockBuilder(View).provide({
      provide: SOURCE,
      useValue: 'production',
    });

    const injector =
      TestBed.createComponent(View).debugElement.injector;
    expect(injector.get(PUBLIC_URL)).toBe('mock');
    expect(injector.get(SOURCE)).toBe('production');
  });

  it('keeps an implicit alias to the supplied target', async () => {
    await MockBuilder(View).provide({
      provide: SOURCE,
      useValue: 'production',
    });

    const injector =
      TestBed.createComponent(View).debugElement.injector;
    expect(injector.get(PUBLIC_URL)).toBe('production');
  });

  it('keeps the original alias when a local keep overrides the global mock', async () => {
    ngMocks.globalMock(PUBLIC_URL);
    await MockBuilder(View)
      .keep(PUBLIC_URL)
      .provide({ provide: SOURCE, useValue: 'production' });

    const injector =
      TestBed.createComponent(View).debugElement.injector;
    expect(injector.get(PUBLIC_URL)).toBe('production');
  });
});
