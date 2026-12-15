import {
  Component,
  forwardRef,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
} from 'ng-mocks';

let rootCalls = 0;
let moduleCalls = 0;
let unusedFactoryCalls = 0;

@Injectable({ providedIn: 'root' })
class RootService {
  public constructor() {
    rootCalls += 1;
  }
}

const ALIAS = new InjectionToken<RootService>('root alias');
const OTHER_ALIAS = new InjectionToken<RootService>('other alias');
const MULTI = new InjectionToken<RootService[]>('multi aliases');

const UNUSED = new InjectionToken<RootService>(
  'unused module service',
);

@NgModule({
  providers: [
    { provide: ALIAS, useExisting: forwardRef(() => RootService) },
    {
      provide: UNUSED,
      useFactory: () => {
        unusedFactoryCalls += 1;
        return new RootService();
      },
    },
  ],
})
class AliasModule {
  public constructor() {
    moduleCalls += 1;
  }
}

@Component({
  selector: 'root-alias-consumer',
  standalone: true,
  template: '',
})
class Consumer {
  public readonly alias = inject(ALIAS);
  public readonly direct = inject(RootService);
}

@Component({
  selector: 'root-alias-kept-consumer',
  standalone: true,
  template: '',
})
class KeptConsumer {
  public readonly direct = inject(RootService);
  public readonly alias = inject(ALIAS);
}

@Component({
  standalone: true,
  template: '',
  providers: [{ provide: ALIAS, useExisting: RootService }],
})
class NodeConsumer {
  public readonly alias = inject(ALIAS);
  public readonly direct = inject(RootService);
}

@Component({
  selector: 'root-alias-multi-consumer',
  standalone: true,
  template: '',
})
class MultiConsumer {
  public readonly multi = inject(MULTI);
  public readonly direct = inject(RootService);
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('root-providers:declaration-aliases', () => {
  beforeEach(() => {
    rootCalls = 0;
    moduleCalls = 0;
    unusedFactoryCalls = 0;
  });

  it('keeps a local root after the test reads a mocked alias', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(KeptConsumer, { rootDependencies: 'keep' })
      .provide({ provide: ALIAS, useExisting: RootService });

    const alias = TestBed.inject(ALIAS);
    expect(isMockOf(alias, RootService)).toBe(true);
    expect(rootCalls).toBe(0);

    const consumer =
      TestBed.createComponent(KeptConsumer).componentInstance;
    expect(consumer.alias).toBe(consumer.direct);
    expect(consumer.direct).not.toBe(alias);
    expect(isMockOf(consumer.direct, RootService)).toBe(false);
    expect(rootCalls).toBe(1);
    expect(TestBed.inject(ALIAS)).toBe(alias);
  });

  it('uses the root mock for an alias read before the component is created', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer)
      .provide({ provide: ALIAS, useExisting: RootService });
    expect(TestBed.inject(ALIAS)).toBe(TestBed.inject(RootService));

    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
    expect(consumer.alias).toBe(consumer.direct);
    expect(TestBed.inject(RootService)).toBe(consumer.direct);
    expect(TestBed.inject(ALIAS)).toBe(consumer.direct);
  });

  it('shares a previously read alias when the component also requests a mock', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' })
      .provide({ provide: ALIAS, useExisting: RootService });
    expect(TestBed.inject(ALIAS)).toBe(TestBed.inject(RootService));

    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
    expect(consumer.alias).toBe(consumer.direct);
    expect(TestBed.inject(RootService)).toBe(consumer.direct);
    expect(TestBed.inject(ALIAS)).toBe(consumer.direct);
  });

  for (const testFirst of [true, false]) {
    it(
      'resolves a builder alias for its current consumer, test first ' +
        testFirst,
      async () => {
        await MockBuilder()
          .keep(NG_MOCKS_ROOT_PROVIDERS)
          .keep(Consumer, { rootDependencies: 'mock' })
          .keep(KeptConsumer, { rootDependencies: 'keep' })
          .provide({ provide: ALIAS, useExisting: RootService });
        if (testFirst) {
          expect(TestBed.inject(ALIAS)).toBe(
            TestBed.inject(RootService),
          );
          expect(
            TestBed.createComponent(KeptConsumer).componentInstance
              .alias,
          ).toBe(TestBed.inject(RootService));
        }

        const consumer =
          TestBed.createComponent(Consumer).componentInstance;
        expect(isMockOf(consumer.direct, RootService)).toBe(true);
        expect(consumer.alias).toBe(consumer.direct);
        expect(TestBed.inject(ALIAS)).toBe(
          TestBed.inject(RootService),
        );
        expect(consumer.alias).not.toBe(TestBed.inject(ALIAS));
        const kept =
          TestBed.createComponent(KeptConsumer).componentInstance;
        expect(kept.alias).toBe(kept.direct);
        expect(kept.direct).toBe(TestBed.inject(RootService));
        expect(rootCalls).toBe(1);
      },
    );
  }

  it('resolves a kept module alias without rerunning its module constructor', async () => {
    await MockBuilder(AliasModule)
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' });

    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(isMockOf(consumer.alias, RootService)).toBe(true);
    expect(consumer.alias).toBe(consumer.direct);
    expect(TestBed.inject(ALIAS)).toBe(TestBed.inject(RootService));
    expect(moduleCalls).toBe(1);
    expect(unusedFactoryCalls).toBe(0);
    expect(rootCalls).toBe(1);
  });

  it('uses a concrete builder provider in preference to an imported alias', async () => {
    const value = new RootService();
    await MockBuilder(AliasModule)
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' })
      .provide({ provide: ALIAS, useValue: value });

    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(value);
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
    expect(TestBed.inject(ALIAS)).toBe(value);
  });

  it('uses the alias recipe from an overridden module', async () => {
    const value = new RootService();
    await MockBuilder(AliasModule)
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' })
      .beforeCompileComponents(testBed =>
        testBed.overrideModule(AliasModule, {
          set: { providers: [{ provide: ALIAS, useValue: value }] },
        }),
      );

    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(value);
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
    expect(moduleCalls).toBe(1);
    expect(rootCalls).toBe(1);
  });

  it('uses explicit alias overrides inside a chain', async () => {
    const value = new RootService();
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' })
      .provide({ provide: ALIAS, useExisting: OTHER_ALIAS })
      .provide({ provide: OTHER_ALIAS, useExisting: RootService })
      .beforeCompileComponents(testBed =>
        testBed.overrideProvider(OTHER_ALIAS, { useValue: value }),
      );

    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(value);
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
    expect(TestBed.inject(ALIAS)).toBe(value);
  });

  it('leaves circular alias errors to Angular', async () => {
    await MockBuilder()
      .keep(Consumer, { rootDependencies: 'keep' })
      .provide({ provide: ALIAS, useExisting: OTHER_ALIAS })
      .provide({ provide: OTHER_ALIAS, useExisting: ALIAS });

    let message: string | undefined;
    try {
      TestBed.createComponent(Consumer);
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain('NG0200');
  });

  it('lets the node injector create its own alias', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(NodeConsumer, { rootDependencies: 'mock' });

    const fixture = TestBed.createComponent(NodeConsumer);
    expect(fixture.componentInstance.alias).toBe(
      TestBed.inject(RootService),
    );
    expect(fixture.componentInstance.alias).toBe(
      fixture.debugElement.injector.get(ALIAS),
    );
    expect(
      isMockOf(fixture.componentInstance.direct, RootService),
    ).toBe(true);
    expect(rootCalls).toBe(1);
  });

  it('preserves the injector-owned array of multi aliases', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(MultiConsumer, { rootDependencies: 'mock' })
      .provide({
        provide: MULTI,
        useExisting: RootService,
        multi: true,
      });

    const consumer =
      TestBed.createComponent(MultiConsumer).componentInstance;
    expect(consumer.multi).toBe(TestBed.inject(MULTI));
    expect(consumer.multi.length).toBe(1);
    expect(consumer.multi[0]).toBe(TestBed.inject(RootService));
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
  });
  it('uses a forwardRef class provider through an alias', async () => {
    const value = new RootService();
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' })
      .provide({
        provide: forwardRef(() => RootService),
        useValue: value,
      })
      .provide({ provide: ALIAS, useExisting: RootService });
    expect(TestBed.inject(RootService)).toBe(value);
    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.direct).toBe(value);
    expect(consumer.alias).toBe(value);
  });

  it('respects native module overrides', async () => {
    const value = new RootService();
    await MockBuilder(AliasModule)
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' })
      .beforeCompileComponents(testBed => {
        testBed.overrideModule(AliasModule, {
          add: {
            providers: [{ provide: RootService, useValue: value }],
          },
        });
      });
    expect(TestBed.inject(RootService)).toBe(value);
    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.direct).toBe(value);
    expect(consumer.alias).toBe(value);
  });
});
