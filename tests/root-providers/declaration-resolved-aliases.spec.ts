import {
  Component,
  forwardRef,
  inject,
  Injectable,
  InjectionToken,
  Injector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {}

@Injectable({ providedIn: 'root' })
class OtherRoot {}

const ALIAS = new InjectionToken<RootService>('root alias');
const INTERMEDIATE = new InjectionToken<RootService>(
  'intermediate alias',
);

@Component({ standalone: true, template: '' })
class Consumer {
  public readonly alias = inject(ALIAS);
  public readonly direct = inject(RootService);
}

/**
 * Resolving a lazy alias too early or twice could give one root service two identities.
 * Check getters and forward references through intermediate and multi aliases in both lookup orders.
 * Preserve supplied values, implicit class providers and the scope of a declaration's local mock.
 */
describe('root-providers:resolved aliases', () => {
  it('uses the implicit class when a forward reference returns an unset alias', async () => {
    @Injectable()
    class FieldClient {
      public readonly root = inject(RootService);
    }

    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [
        forwardRef(() => ({
          provide: FieldClient,
          get useExisting() {
            return undefined;
          },
        })),
      ],
    });
    const client = TestBed.inject(FieldClient);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
  });

  it('uses the implicit class when Angular registers an unset alias getter', async () => {
    @Injectable()
    class FieldClient {
      public readonly root = inject(RootService);
    }

    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: FieldClient,
          get useExisting() {
            return undefined;
          },
        },
      ],
    });
    const client = TestBed.inject(FieldClient);
    expect(isMockOf(client.root, RootService)).toBe(true);
    expect(client.root).toBe(TestBed.inject(RootService));
  });

  it('keeps the first direct instance when an alias target is still lazy', async () => {
    let reads = 0;
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ALIAS,
          useExisting: forwardRef(() => {
            reads += 1;
            return RootService;
          }),
        },
      ],
    });
    TestBed.inject(Injector);
    const registered = reads;
    const direct = TestBed.inject(RootService);
    expect(reads).toBe(registered);
    expect(TestBed.inject(ALIAS)).toBe(direct);
    expect(TestBed.inject(RootService)).toBe(direct);
    expect(reads).toBe(registered + 1);
  });

  it('keeps the first direct instance when an intermediate alias is requested next', async () => {
    let reads = 0;
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [
        { provide: ALIAS, useExisting: INTERMEDIATE },
        {
          provide: INTERMEDIATE,
          useExisting: forwardRef(() => {
            reads += 1;
            return RootService;
          }),
        },
      ],
    });
    const direct = TestBed.inject(RootService);
    const registered = reads;
    expect(TestBed.inject(INTERMEDIATE)).toBe(direct);
    expect(TestBed.inject(ALIAS)).toBe(direct);
    expect(TestBed.inject(RootService)).toBe(direct);
    expect(reads).toBe(registered + 1);
  });

  it('lets Angular choose a getter alias on first injection', () => {
    let selected = OtherRoot;
    TestBed.configureTestingModule({
      imports: [Consumer],
      providers: [
        {
          provide: ALIAS,
          get useExisting() {
            return selected;
          },
        },
      ],
    });
    TestBed.inject(Injector);
    selected = RootService;
    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(consumer.direct);
    expect(consumer.direct instanceof RootService).toBe(true);
  });

  it('uses the getter target at first injection when a declaration requests the alias', async () => {
    let selected = OtherRoot;
    await MockBuilder(Consumer);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ALIAS,
          get useExisting() {
            return selected;
          },
        },
      ],
    });
    TestBed.inject(Injector);
    selected = RootService;
    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(consumer.direct);
    expect(isMockOf(consumer.alias, RootService)).toBe(true);
  });

  it('lets Angular resolve a forward reference to a supplied value once', () => {
    let reads = 0;
    const supplied = new RootService();
    TestBed.configureTestingModule({
      imports: [Consumer],
      providers: [
        {
          provide: ALIAS,
          useExisting: forwardRef(() => {
            reads += 1;
            return INTERMEDIATE;
          }),
        },
        { provide: INTERMEDIATE, useValue: supplied },
      ],
    });
    TestBed.inject(Injector);
    const registered = reads;
    expect(
      TestBed.createComponent(Consumer).componentInstance.alias,
    ).toBe(supplied);
    expect(reads).toBe(registered + 1);
  });

  it('resolves a forward reference to a supplied value once with a mocked root', async () => {
    let reads = 0;
    const supplied = new RootService();
    await MockBuilder(Consumer);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ALIAS,
          useExisting: forwardRef(() => {
            reads += 1;
            return INTERMEDIATE;
          }),
        },
        { provide: INTERMEDIATE, useValue: supplied },
      ],
    });
    TestBed.inject(Injector);
    const registered = reads;
    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(supplied);
    expect(reads).toBe(registered + 1);
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
    expect(TestBed.inject(ALIAS)).toBe(supplied);
    expect(reads).toBe(registered + 1);
  });

  it('uses the intermediate getter target on first injection and retains it', async () => {
    let selected = OtherRoot;
    await MockBuilder(Consumer);
    TestBed.configureTestingModule({
      providers: [
        { provide: ALIAS, useExisting: INTERMEDIATE },
        {
          provide: INTERMEDIATE,
          get useExisting() {
            return selected;
          },
        },
      ],
    });
    TestBed.inject(Injector);
    selected = RootService;
    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(consumer.direct);
    expect(isMockOf(consumer.alias, RootService)).toBe(true);
    selected = OtherRoot;
    expect(TestBed.inject(INTERMEDIATE)).toBe(consumer.direct);
    expect(TestBed.inject(ALIAS)).toBe(consumer.direct);
  });

  it('lets Angular choose the getter target when the alias is injected first', async () => {
    let selected = OtherRoot;
    await MockBuilder(Consumer);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ALIAS,
          get useExisting() {
            return selected;
          },
        },
      ],
    });
    TestBed.inject(Injector);
    selected = RootService;
    const injected = TestBed.inject(ALIAS);
    expect(injected).toBe(TestBed.inject(RootService));
    selected = OtherRoot;
    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(consumer.direct);
    expect(isMockOf(consumer.alias, RootService)).toBe(true);
  });

  it('resolves each forwarded multi alias to a supplied value only once', async () => {
    const multi = new InjectionToken<RootService[]>('multi aliases');
    @Component({ standalone: true, template: '' })
    class MultiConsumer {
      public readonly values = inject(multi);
    }

    let reads = 0;
    const supplied = new RootService();
    await MockBuilder(MultiConsumer);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: multi,
          multi: true,
          useExisting: forwardRef(() => {
            reads += 1;
            return INTERMEDIATE;
          }),
        },
        { provide: INTERMEDIATE, useValue: supplied },
      ],
    });
    TestBed.inject(Injector);
    const registered = reads;
    const consumer =
      TestBed.createComponent(MultiConsumer).componentInstance;
    expect(consumer.values[0]).toBe(supplied);
    expect(reads).toBe(registered + 1);
    expect(TestBed.inject(multi)).toBe(consumer.values);
    expect(reads).toBe(registered + 1);
  });

  it('lets Angular reuse the target of an injected alias', async () => {
    let reads = 0;
    await MockBuilder(Consumer).provide({
      provide: ALIAS,
      useExisting: forwardRef(() => {
        reads += 1;
        return RootService;
      }),
    });
    const instance = TestBed.inject(ALIAS);
    const registered = reads;
    expect(registered).toBeGreaterThan(0);

    expect(TestBed.inject(ALIAS)).toBe(instance);
    expect(reads).toBe(registered);
  });

  it('reuses the alias after a declaration selects the shared root mock', async () => {
    let reads = 0;
    await MockBuilder(Consumer).provide({
      provide: ALIAS,
      useExisting: forwardRef(() => {
        reads += 1;
        return RootService;
      }),
    });
    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(consumer.direct);
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
    const registered = reads;

    expect(TestBed.inject(ALIAS)).toBe(consumer.direct);
    expect(TestBed.inject(ALIAS)).toBe(consumer.direct);
    expect(reads).toBe(registered);
  });

  it('keeps a forwarded empty token in the chain when another consumer uses it', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' })
      .provide({ provide: ALIAS, useExisting: forwardRef(() => '') })
      .provide({ provide: '', useExisting: RootService });

    const first = TestBed.createComponent(Consumer).componentInstance;
    expect(first.alias).toBe(first.direct);
    expect(isMockOf(first.direct, RootService)).toBe(true);

    const second =
      TestBed.createComponent(Consumer).componentInstance;
    expect(second.alias).toBe(second.direct);
    expect(second.direct).toBe(first.direct);
    expect(TestBed.inject(ALIAS)).toBe(TestBed.inject(RootService));
    expect(TestBed.inject(ALIAS)).not.toBe(second.alias);
  });

  it('uses the intermediate target for a local mock without changing the shared alias', async () => {
    let reads = 0;
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' })
      .provide({ provide: ALIAS, useExisting: INTERMEDIATE })
      .provide({
        provide: INTERMEDIATE,
        useExisting: forwardRef(() => {
          reads += 1;
          return RootService;
        }),
      });
    const instance = TestBed.inject(ALIAS);
    expect(instance).toBe(TestBed.inject(RootService));
    const registered = reads;

    const consumer =
      TestBed.createComponent(Consumer).componentInstance;
    expect(consumer.alias).toBe(consumer.direct);
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
    expect(consumer.alias).not.toBe(instance);
    expect(TestBed.inject(ALIAS)).toBe(instance);
    expect(reads).toBe(registered);
  });
});
