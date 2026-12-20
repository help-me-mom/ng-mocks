import {
  Component,
  createComponent,
  EnvironmentInjector,
  inject,
  Injectable,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class Lifetime {}

@Injectable()
class Local {
  public readonly value = inject(Lifetime);
}

@Component({ standalone: true, template: '', providers: [Local] })
class Host {}

/**
 * A lazy component provider could inherit a root mock from a later TestBed after a flush.
 * Create the same host in both environments and check that its provider gets the original
 * real service in the retained injector and the shared mock in the current one.
 */
describe('root-providers:retained node', () => {
  it('keeps the first local provider independent of a later root mock', () => {
    TestBed.configureTestingModule({
      ...MockBuilder()
        .keep(Host, { shallow: false, rootDependencies: 'mock' })
        .build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    const real = first.get(Lifetime);
    expect(isMockOf(real, Lifetime)).toBe(false);
    try {
      ngMocks.flushTestBed();
      TestBed.configureTestingModule({
        ...MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS).build(),
        teardown: { destroyAfterEach: false },
      });
      const second = TestBed.inject(EnvironmentInjector);
      try {
        const ref = createComponent(Host, {
          environmentInjector: first,
        });
        try {
          expect(ref.injector.get(Local).value).toBe(real);
          expect(first.get(Lifetime)).toBe(real);
        } finally {
          ref.destroy();
        }
        const current =
          TestBed.createComponent(Host).debugElement.injector.get(
            Local,
          );
        expect(isMockOf(current.value, Lifetime)).toBe(true);
        expect(second.get(Lifetime)).toBe(current.value);
      } finally {
        second.destroy();
      }
    } finally {
      first.destroy();
    }
  });
});
