import {
  Component,
  EnvironmentInjector,
  inject,
  Injectable,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class Lifetime {}

@Component({ standalone: true, template: '' })
class Owner {
  public readonly value = inject(Lifetime);
}

@NgModule({})
class BrokenModule {
  public constructor() {
    throw new Error('module setup failed');
  }
}

describe('root-providers:declaration faster', () => {
  ngMocks.faster();

  it('preserves the error when the module fails before the injector is ready', async () => {
    await MockBuilder(BrokenModule);
    expect(() => TestBed.inject(EnvironmentInjector)).toThrow(
      new Error('module setup failed'),
    );
  });

  it('keeps the previous runtime mock available when the old injector is retained', async () => {
    await MockBuilder(Owner);
    TestBed.configureTestingModule({
      teardown: { destroyAfterEach: false },
    });
    const injector = TestBed.inject(EnvironmentInjector);
    try {
      const mock =
        TestBed.createComponent(Owner).componentInstance.value;
      expect(isMockOf(mock, Lifetime)).toBe(true);
      ngMocks.flushTestBed();
      const next =
        TestBed.createComponent(Owner).componentInstance.value;
      expect(next).not.toBe(mock);
      expect(injector.get(Lifetime)).toBe(mock);
      expect(TestBed.inject(Lifetime)).toBe(next);
    } finally {
      injector.destroy();
    }
  });

  it('leaves the old injector destroyed after flushing a cached module', async () => {
    await MockBuilder(Owner);
    TestBed.configureTestingModule({
      teardown: { destroyAfterEach: true },
    });
    const injector = TestBed.inject(EnvironmentInjector);
    const mock =
      TestBed.createComponent(Owner).componentInstance.value;
    expect(isMockOf(mock, Lifetime)).toBe(true);
    expect(injector.get(Lifetime)).toBe(mock);

    ngMocks.flushTestBed();
    expect(() => injector.get(Lifetime)).toThrow();
    const next =
      TestBed.createComponent(Owner).componentInstance.value;
    expect(isMockOf(next, Lifetime)).toBe(true);
    expect(next).not.toBe(mock);
  });
});
