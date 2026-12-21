import {
  Component,
  EnvironmentInjector,
  inject,
  Injectable,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class Lifetime {}

@Component({ standalone: true, template: '' })
class Owner {
  public readonly value = inject(Lifetime);
}

/**
 * A flush replaces the injector while ngMocks.faster keeps the compiled module.
 * Check both teardown policies and the lifetime of the previous mock.
 */
describe('ngMocks.faster:injector teardown', () => {
  ngMocks.faster();

  it('keeps the previous runtime mock available when the old injector is retained', async () => {
    const compiled = await MockBuilder(Owner);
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
      expect(isMockOf(next, Lifetime)).toBe(true);
      expect(next).not.toBe(mock);
      expect(injector.get(Lifetime)).toBe(mock);
      expect(TestBed.inject(Lifetime)).toBe(next);

      TestBed.resetTestingModule();
      expect((await MockBuilder(Owner)) === compiled).toBe(true);
    } finally {
      injector.destroy();
    }
  });

  it('leaves the old injector destroyed after flushing a cached module', async () => {
    const compiled = await MockBuilder(Owner);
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

    TestBed.resetTestingModule();
    expect((await MockBuilder(Owner)) === compiled).toBe(true);
  });
});
