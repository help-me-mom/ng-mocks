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

@Injectable({ providedIn: 'root' })
class RootService {
  public constructor() {
    rootCalls += 1;
  }
}

const ALIAS = new InjectionToken<RootService>('root alias');
const MULTI = new InjectionToken<RootService[]>('multi aliases');

@Injectable({ providedIn: 'root' })
class OwnerService {
  public readonly child = inject(RootService);
}

const OWNER = new InjectionToken<OwnerService>('owner');

@Component({ standalone: true, template: '' })
class OwnerConsumer {
  public readonly owner = inject(OWNER);
}

@NgModule({
  providers: [{ provide: ALIAS, useExisting: RootService }],
})
class AliasModule {}

@NgModule({})
class EmptyModule {}

@Component({ standalone: true, template: '' })
class Consumer {
  public readonly alias = inject(ALIAS);
  public readonly direct = inject(RootService);
}

@Component({ standalone: true, template: '' })
class DirectConsumer {
  public readonly direct = inject(RootService);
  public readonly alias = inject(ALIAS);
}

@Component({ standalone: true, template: '' })
class MultiConsumer {
  public readonly multi = inject(MULTI);
  public readonly direct = inject(RootService);
}

describe('root-providers:builder alias', () => {
  beforeEach(() => {
    rootCalls = 0;
  });

  it('shares the root mock when the alias is injected first', async () => {
    await MockBuilder(Consumer).provide({
      provide: ALIAS,
      useExisting: RootService,
    });
    const target =
      TestBed.createComponent(Consumer).componentInstance;
    expect(target.alias).toBe(target.direct);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('shares the root mock when the root is injected first', async () => {
    await MockBuilder(DirectConsumer).provide({
      provide: ALIAS,
      useExisting: RootService,
    });
    const target =
      TestBed.createComponent(DirectConsumer).componentInstance;
    expect(target.alias).toBe(target.direct);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('applies the root policy to fields of a service reached through an alias', async () => {
    await MockBuilder(OwnerConsumer)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide(OwnerService)
      .provide({ provide: OWNER, useExisting: OwnerService });
    const target =
      TestBed.createComponent(OwnerConsumer).componentInstance;
    expect(target.owner).toBe(TestBed.inject(OwnerService));
    expect(isMockOf(target.owner.child, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('respects a value supplied over an alias', async () => {
    const alias = { provide: ALIAS, useExisting: RootService };
    const supplied = new RootService();
    await MockBuilder(Consumer).provide({
      ...alias,
      useValue: supplied,
    });
    const target =
      TestBed.createComponent(Consumer).componentInstance;
    expect(target.alias).toBe(supplied);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(1);
  });

  it('respects a factory supplied over an alias', async () => {
    const alias = { provide: ALIAS, useExisting: RootService };
    await MockBuilder(Consumer).provide({
      ...alias,
      useFactory: () => new RootService(),
    });
    const target =
      TestBed.createComponent(Consumer).componentInstance;
    expect(target.alias).toBe(TestBed.inject(ALIAS));
    expect(isMockOf(target.alias, RootService)).toBe(false);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(1);
  });

  it('resolves an alias from a kept module for the standalone consumer', async () => {
    await MockBuilder(Consumer).keep(AliasModule);
    const target =
      TestBed.createComponent(Consumer).componentInstance;
    expect(target.alias).toBe(target.direct);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('resolves an alias added after the initial module build', async () => {
    await MockBuilder(Consumer)
      .keep(EmptyModule)
      .beforeCompileComponents(testBed =>
        testBed.overrideModule(EmptyModule, {
          add: {
            providers: [{ provide: ALIAS, useExisting: RootService }],
          },
        }),
      );
    const target =
      TestBed.createComponent(Consumer).componentInstance;
    expect(target.alias).toBe(target.direct);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('resolves an alias from a later TestBed configuration', async () => {
    await MockBuilder(Consumer);
    TestBed.configureTestingModule({
      providers: [{ provide: ALIAS, useExisting: RootService }],
    });
    const target =
      TestBed.createComponent(Consumer).componentInstance;
    expect(target.alias).toBe(target.direct);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('resolves a forwarded alias from a later TestBed configuration', async () => {
    await MockBuilder(Consumer);
    TestBed.configureTestingModule({
      providers: [
        forwardRef(() => ({
          provide: ALIAS,
          useExisting: RootService,
        })),
      ],
    });
    const target =
      TestBed.createComponent(Consumer).componentInstance;
    expect(target.alias).toBe(target.direct);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('shares an unscoped root mock with an injector-owned multi alias', async () => {
    const supplied = new RootService();
    await MockBuilder(MultiConsumer)
      .provide({
        provide: MULTI,
        useExisting: RootService,
        multi: true,
      })
      .provide({ provide: MULTI, useValue: supplied, multi: true });
    const target =
      TestBed.createComponent(MultiConsumer).componentInstance;
    expect(target.multi).toBe(TestBed.inject(MULTI));
    expect(target.multi.length).toBe(2);
    expect(target.multi[0]).toBe(target.direct);
    expect(target.multi[1]).toBe(supplied);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(TestBed.inject(RootService)).toBe(target.direct);
    expect(rootCalls).toBe(1);
  });

  it('uses the multi alias registered by a forward reference', async () => {
    await MockBuilder(MultiConsumer);
    TestBed.configureTestingModule({
      providers: [
        forwardRef(() => ({
          provide: MULTI,
          useExisting: RootService,
          multi: true,
        })),
      ],
    });
    const target =
      TestBed.createComponent(MultiConsumer).componentInstance;
    expect(target.multi).toBe(TestBed.inject(MULTI));
    expect(target.multi[0]).toBe(target.direct);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('keeps a shared multi alias injected before the consumer is created', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(MultiConsumer, { rootDependencies: 'mock' })
      .provide({
        provide: MULTI,
        useExisting: RootService,
        multi: true,
      });
    const shared = TestBed.inject(MULTI);
    expect(shared[0]).toBe(TestBed.inject(RootService));
    const target =
      TestBed.createComponent(MultiConsumer).componentInstance;

    expect(target.multi).toBe(shared);
    expect(isMockOf(shared[0], RootService)).toBe(false);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(1);
  });

  it('keeps a local mock out of a shared multi array', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(MultiConsumer, { rootDependencies: 'mock' })
      .provide({
        provide: MULTI,
        useExisting: RootService,
        multi: true,
      });
    const target =
      TestBed.createComponent(MultiConsumer).componentInstance;
    expect(target.multi[0]).not.toBe(target.direct);
    expect(isMockOf(target.multi[0], RootService)).toBe(false);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(rootCalls).toBe(1);
  });
});
