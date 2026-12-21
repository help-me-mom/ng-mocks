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

@Component({ standalone: true, template: '' })
class Owner {
  public readonly value = inject(Lifetime);
}

/**
 * An environment injector can outlive flushTestBed and pick up a later root setting.
 * Check that each live injector retains its own declaration settings, overrides and instances.
 * Exercise lazy creation, template replacement and both injector destruction orders.
 */
describe('root-providers:declaration-retained-flush', () => {
  it('does not apply a later declaration setting to an earlier kept sibling', () => {
    @Component({
      standalone: true,
      host: { 'data-provider': 'retained-sibling' },
      template: '',
    })
    class Sibling {
      public readonly value = inject(Lifetime);
    }

    TestBed.configureTestingModule({
      ...MockBuilder()
        .keep(NG_MOCKS_ROOT_PROVIDERS)
        .keep(Owner, { rootDependencies: 'mock' })
        .keep(Sibling)
        .build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    const real = first.get(Lifetime);
    expect(isMockOf(real, Lifetime)).toBe(false);
    expect(
      TestBed.createComponent(Sibling).componentInstance.value,
    ).toBe(real);
    try {
      ngMocks.flushTestBed();
      TestBed.configureTestingModule({
        ...MockBuilder()
          .keep(NG_MOCKS_ROOT_PROVIDERS)
          .keep(Sibling, { rootDependencies: 'mock' })
          .build(),
        teardown: { destroyAfterEach: false },
      });
      const second = TestBed.inject(EnvironmentInjector);
      try {
        expect(
          isMockOf(
            TestBed.createComponent(Sibling).componentInstance.value,
            Lifetime,
          ),
        ).toBe(true);
        const ref = createComponent(Sibling, {
          environmentInjector: first,
        });
        try {
          expect(ref.instance.value).toBe(real);
        } finally {
          ref.destroy();
        }
      } finally {
        second.destroy();
      }
    } finally {
      first.destroy();
    }
  });

  it('keeps the first declaration policy when the next TestBed keeps its roots', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    const original =
      TestBed.createComponent(Owner).componentInstance.value;
    expect(isMockOf(original, Lifetime)).toBe(true);
    try {
      ngMocks.flushTestBed();
      TestBed.configureTestingModule({
        ...MockBuilder()
          .keep(Owner, { rootDependencies: 'keep' })
          .build(),
        teardown: { destroyAfterEach: false },
      });
      const second = TestBed.inject(EnvironmentInjector);
      try {
        expect(
          isMockOf(
            TestBed.createComponent(Owner).componentInstance.value,
            Lifetime,
          ),
        ).toBe(false);
        const ref = createComponent(Owner, {
          environmentInjector: first,
        });
        try {
          expect(ref.instance.value).toBe(original);
        } finally {
          ref.destroy();
        }
      } finally {
        second.destroy();
      }
    } finally {
      first.destroy();
    }
  });

  it('keeps a scoped mock local when a later environment mocks all roots', () => {
    TestBed.configureTestingModule({
      ...MockBuilder()
        .keep(Owner, { rootDependencies: 'mock' })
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
        const ref = createComponent(Owner, {
          environmentInjector: first,
        });
        try {
          expect(isMockOf(ref.instance.value, Lifetime)).toBe(true);
          expect(first.get(Lifetime)).toBe(real);
        } finally {
          ref.destroy();
        }
      } finally {
        second.destroy();
      }
    } finally {
      first.destroy();
    }
  });

  it('isolates provider overrides added after a flush', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    const original =
      TestBed.createComponent(Owner).componentInstance.value;
    expect(isMockOf(original, Lifetime)).toBe(true);
    try {
      ngMocks.flushTestBed();
      const supplied = new Lifetime();
      TestBed.overrideProvider(Lifetime, { useValue: supplied });
      const second = TestBed.inject(EnvironmentInjector);
      try {
        expect(
          TestBed.createComponent(Owner).componentInstance.value,
        ).toBe(supplied);
        expect(first.get(Lifetime)).toBe(original);
      } finally {
        second.destroy();
      }
    } finally {
      first.destroy();
    }
  });

  it('installs the root mock on a replacement template after a flush', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    try {
      ngMocks.flushTestBed();
      TestBed.overrideTemplate(Owner, 'changed');
      const fixture = TestBed.createComponent(Owner);
      try {
        fixture.detectChanges();
        expect(ngMocks.formatText(fixture)).toBe('changed');
        expect(
          isMockOf(fixture.componentInstance.value, Lifetime),
        ).toBe(true);
        expect(TestBed.inject(Lifetime)).toBe(
          fixture.componentInstance.value,
        );
      } finally {
        fixture.destroy();
        TestBed.inject(EnvironmentInjector).destroy();
      }
    } finally {
      first.destroy();
    }
  });

  it('uses the live environment when the older one is destroyed first', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    ngMocks.flushTestBed();
    const second = TestBed.inject(EnvironmentInjector);
    first.destroy();
    try {
      const ref = createComponent(Owner, {
        environmentInjector: second,
      });
      try {
        expect(isMockOf(ref.instance.value, Lifetime)).toBe(true);
        expect(second.get(Lifetime)).toBe(ref.instance.value);
      } finally {
        ref.destroy();
      }
    } finally {
      second.destroy();
    }
  });

  it('uses the retained injector for a lazy component provider', () => {
    @Injectable()
    class Local {
      public readonly value = inject(Lifetime);
    }
    @Component({ standalone: true, template: '', providers: [Local] })
    class Host {}

    TestBed.configureTestingModule({
      ...MockBuilder()
        .keep(Host, { shallow: false })
        .mock(NG_MOCKS_ROOT_PROVIDERS)
        .build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    ngMocks.flushTestBed();
    const second = TestBed.inject(EnvironmentInjector);
    try {
      const ref = createComponent(Host, {
        environmentInjector: first,
      });
      try {
        const local = ref.injector.get(Local);
        expect(isMockOf(local.value, Lifetime)).toBe(true);
        expect(first.get(Lifetime)).toBe(local.value);
      } finally {
        ref.destroy();
      }
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  it('keeps the original environment usable after the newer one is destroyed', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    try {
      ngMocks.flushTestBed();
      const second = TestBed.inject(EnvironmentInjector);
      second.destroy();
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

  it('creates the first instance in a retained injector after initializing its replacement', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(Owner).build(),
      teardown: { destroyAfterEach: false },
    });
    const first = TestBed.inject(EnvironmentInjector);
    ngMocks.flushTestBed();
    const second = TestBed.inject(EnvironmentInjector);
    try {
      const earlier = createComponent(Owner, {
        environmentInjector: first,
      });
      try {
        expect(isMockOf(earlier.instance.value, Lifetime)).toBe(true);
        expect(first.get(Lifetime)).toBe(earlier.instance.value);
        const later = createComponent(Owner, {
          environmentInjector: second,
        });
        try {
          expect(isMockOf(later.instance.value, Lifetime)).toBe(true);
          expect(second.get(Lifetime)).toBe(later.instance.value);
          expect(later.instance.value).not.toBe(
            earlier.instance.value,
          );
        } finally {
          later.destroy();
        }
      } finally {
        earlier.destroy();
      }
    } finally {
      first.destroy();
      second.destroy();
    }
  });
});
