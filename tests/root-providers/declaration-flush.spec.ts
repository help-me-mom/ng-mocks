import {
  Component,
  createComponent,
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

describe('root-providers:declaration-flush', () => {
  it('can create the first component in a retained environment after a flush', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    try {
      ngMocks.flushTestBed();
      const ref = createComponent(Owner, {
        environmentInjector: first,
      });
      try {
        expect(isMockOf(ref.instance.value, Lifetime)).toBe(true);
        expect(first.get(Lifetime)).toBe(ref.instance.value);
      } finally {
        ref.destroy();
      }
    } finally {
      first.destroy();
    }
  });

  it('isolates live injectors and restores both on reset', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    try {
      const original =
        TestBed.createComponent(Owner).componentInstance.value;
      expect(isMockOf(original, Lifetime)).toBe(true);

      ngMocks.flushTestBed();
      const second = TestBed.inject(EnvironmentInjector);
      try {
        const next =
          TestBed.createComponent(Owner).componentInstance.value;
        expect(isMockOf(next, Lifetime)).toBe(true);
        expect(next).not.toBe(original);
        expect(first.get(Lifetime)).toBe(original);
        expect(second.get(Lifetime)).toBe(next);

        TestBed.resetTestingModule();
        expect(isMockOf(first.get(Lifetime), Lifetime)).toBe(false);
        expect(isMockOf(second.get(Lifetime), Lifetime)).toBe(false);
      } finally {
        second.destroy();
      }
    } finally {
      first.destroy();
    }
  });
});
