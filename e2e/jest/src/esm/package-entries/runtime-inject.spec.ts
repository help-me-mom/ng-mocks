import {
  Component,
  EnvironmentInjector,
  inject,
  Injectable,
  ɵgetComponentDef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { isMockOf, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Injectable({ providedIn: 'root' })
class Lifetime {}

@Component({ standalone: true, template: '' })
class Owner {
  public readonly value = inject(Lifetime);
}

describe('package entries:runtime injection', () => {
  it('restores a CommonJS injector when the ESM entry resets TestBed', () => {
    const definition = ɵgetComponentDef(Owner)!;
    const factory = definition.factory;
    TestBed.configureTestingModule({
      ...commonJs.MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const env = TestBed.inject(EnvironmentInjector);
    try {
      const mock =
        TestBed.createComponent(Owner).componentInstance.value;
      expect(isMockOf(mock, Lifetime)).toBe(true);
      expect(env.get(Lifetime)).toBe(mock);
      expect(definition.factory).not.toBe(factory);

      // TestBed leaves the injector alive, so the reset hook must restore it.
      TestBed.resetTestingModule();
      expect(isMockOf(env.get(Lifetime), Lifetime)).toBe(false);
      // The CommonJS listener observer must release the component factory too.
      expect(definition.factory).toBe(factory);
    } finally {
      env.destroy();
    }
  });

  it('keeps the active factory when a prior injector is destroyed after a flush', () => {
    TestBed.configureTestingModule({
      ...commonJs.MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    let second: EnvironmentInjector | undefined;
    try {
      ngMocks.flushTestBed();
      second = TestBed.inject(EnvironmentInjector);
      expect(second).not.toBe(first);

      // The first injector still owns a cleanup callback for the same declaration.
      first.destroy();
      const mock =
        TestBed.createComponent(Owner).componentInstance.value;
      expect(isMockOf(mock, Lifetime)).toBe(true);
      expect(second.get(Lifetime)).toBe(mock);
    } finally {
      if (!first.destroyed) {
        first.destroy();
      }
      if (second && !second.destroyed) {
        second.destroy();
      }
    }
  });
});
