import {
  Component,
  DestroyRef,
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

@Component({ standalone: true, template: '' })
class Owner {
  public readonly value = inject(Lifetime);
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('root-providers:mock-destroy-ref', () => {
  afterEach(() => ngMocks.defaultMock(Lifetime));

  for (const scoped of [false, true]) {
    it(
      'runs the customization in the owning injector, scoped ' +
        scoped,
      () => {
        let disposals = 0;
        let owningRef: DestroyRef | undefined;
        ngMocks.defaultMock(Lifetime, () => {
          owningRef = inject(DestroyRef);
          owningRef.onDestroy(() => {
            disposals += 1;
          });
        });
        const builder = scoped
          ? MockBuilder()
              .keep(NG_MOCKS_ROOT_PROVIDERS)
              .keep(Owner, { rootDependencies: 'mock' })
          : MockBuilder(Owner);
        TestBed.configureTestingModule({
          ...builder.build(),
          teardown: { destroyAfterEach: true },
        });

        const fixture = TestBed.createComponent(Owner);
        expect(
          isMockOf(fixture.componentInstance.value, Lifetime),
        ).toBe(true);
        expect(owningRef).toBe(
          TestBed.inject(EnvironmentInjector).get(DestroyRef),
        );
        fixture.destroy();
        expect(disposals).toBe(0);
        TestBed.resetTestingModule();
        expect(disposals).toBe(1);
      },
    );
  }
});
