import {
  Component,
  inject,
  Injectable,
  InjectionToken,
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

const MULTI = new InjectionToken<RootService[]>('multi aliases');

@Component({ standalone: true, template: '' })
class MultiConsumer {
  public readonly multi = inject(MULTI);
  public readonly direct = inject(RootService);
}

@Component({ standalone: true, template: '' })
class DirectConsumer {
  public readonly direct = inject(RootService);
  public readonly multi = inject(MULTI);
}

/**
 * A declaration's root setting could leak into a multi provider shared by the test.
 * Check both injection orders when the declaration and TestBed keep or mock the same root.
 * Count real constructions and check how inherited, lazy and replaced aliases affect identity.
 */
describe('root-providers:multi alias scopes', () => {
  beforeEach(() => {
    rootCalls = 0;
  });

  it('ignores a late alias replaced by a value before injection', async () => {
    const alias = new InjectionToken<RootService>('late root alias');
    const supplied = new RootService();
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [
        { provide: alias, useExisting: RootService },
        { provide: alias, useValue: supplied },
      ],
    });
    expect(TestBed.inject(alias)).toBe(supplied);
    expect(isMockOf(TestBed.inject(RootService), RootService)).toBe(
      false,
    );
    expect(rootCalls).toBe(2);
  });

  it('respects a kept root for both the alias and the direct lookup', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(RootService);
    TestBed.configureTestingModule({
      providers: [
        { provide: MULTI, multi: true, useExisting: RootService },
      ],
    });
    const direct = TestBed.inject(RootService);
    expect(TestBed.inject(MULTI)[0]).toBe(direct);
    expect(isMockOf(direct, RootService)).toBe(false);
    expect(rootCalls).toBe(1);
  });

  it('uses the root declared by an inherited alias without calling the real constructor', async () => {
    const alias = new InjectionToken<RootService>('late root alias');
    const defaults = { useExisting: RootService };
    const recipe: {
      provide: InjectionToken<RootService>;
      useExisting: typeof RootService;
    } = Object.create(defaults);
    recipe.provide = alias;
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({ providers: [recipe] });
    const direct = TestBed.inject(RootService);
    expect(TestBed.inject(alias)).toBe(direct);
    expect(isMockOf(direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('keeps the first direct instance for a lazy multi alias', async () => {
    let reads = 0;
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: MULTI,
          multi: true,
          get useExisting() {
            reads += 1;
            return RootService;
          },
        },
      ],
    });
    const direct = TestBed.inject(RootService);
    const registered = reads;
    expect(TestBed.inject(MULTI)[0]).toBe(direct);
    expect(TestBed.inject(RootService)).toBe(direct);
    expect(reads).toBe(registered + 1);
  });

  it('shares a late singleton alias when TestBed requests its root first', async () => {
    const alias = new InjectionToken<RootService>('late root alias');
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [{ provide: alias, useExisting: RootService }],
    });
    const direct = TestBed.inject(RootService);
    expect(TestBed.inject(alias)).toBe(direct);
    expect(TestBed.inject(RootService)).toBe(direct);
    expect(isMockOf(direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('shares a late multi alias when TestBed requests its root first', async () => {
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [
        { provide: MULTI, multi: true, useExisting: RootService },
      ],
    });
    const direct = TestBed.inject(RootService);
    expect(TestBed.inject(MULTI)[0]).toBe(direct);
    expect(TestBed.inject(RootService)).toBe(direct);
    expect(isMockOf(direct, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
  });

  it('uses the test-wide mock when TestBed requests a late multi alias first', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(MultiConsumer, { rootDependencies: 'mock' });
    TestBed.configureTestingModule({
      providers: [
        { provide: MULTI, multi: true, useExisting: RootService },
      ],
    });
    const shared = TestBed.inject(MULTI);
    const target =
      TestBed.createComponent(MultiConsumer).componentInstance;
    expect(target.multi).toBe(shared);
    expect(shared[0]).toBe(target.direct);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(shared[0]).toBe(TestBed.inject(RootService));
    expect(rootCalls).toBe(0);
  });

  it('uses the test-wide mock when TestBed requests a late singleton alias first', async () => {
    const alias = new InjectionToken<RootService>('late root alias');
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [{ provide: alias, useExisting: RootService }],
    });
    const shared = TestBed.inject(alias);
    expect(isMockOf(shared, RootService)).toBe(true);
    expect(shared).toBe(TestBed.inject(RootService));
    expect(rootCalls).toBe(0);
  });

  it('shares the root mock when both policies request it', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(MultiConsumer, { rootDependencies: 'mock' });
    TestBed.configureTestingModule({
      providers: [
        { provide: MULTI, multi: true, useExisting: RootService },
      ],
    });
    const target =
      TestBed.createComponent(MultiConsumer).componentInstance;
    expect(target.multi[0]).toBe(target.direct);
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(target.multi[0]).toBe(TestBed.inject(RootService));
    expect(rootCalls).toBe(0);
  });

  it('keeps the shared mock in the array with a local keep', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(MultiConsumer, { rootDependencies: 'keep' });
    TestBed.configureTestingModule({
      providers: [
        { provide: MULTI, multi: true, useExisting: RootService },
      ],
    });
    const target =
      TestBed.createComponent(MultiConsumer).componentInstance;
    expect(isMockOf(target.multi[0], RootService)).toBe(true);
    expect(target.multi[0]).toBe(TestBed.inject(RootService));
    expect(isMockOf(target.direct, RootService)).toBe(false);
    expect(rootCalls).toBe(1);
  });

  it('keeps a local mock out of a shared array when the direct field comes first', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(DirectConsumer, { rootDependencies: 'mock' });
    TestBed.configureTestingModule({
      providers: [
        { provide: MULTI, multi: true, useExisting: RootService },
      ],
    });
    const target =
      TestBed.createComponent(DirectConsumer).componentInstance;
    expect(isMockOf(target.direct, RootService)).toBe(true);
    expect(target.multi[0]).not.toBe(target.direct);
    expect(target.multi[0]).toBe(TestBed.inject(RootService));
    expect(rootCalls).toBe(1);
  });
});
