import {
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

let constructions = 0;

@Injectable({ providedIn: 'root' })
class RootService {
  public constructor() {
    constructions += 1;
  }
}

class ModuleService {
  public readonly root = inject(RootService);
}

const OWNER = new InjectionToken<ModuleService>('owner');

@NgModule({})
class TargetModule {}

describe('root-providers:module overrides', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('mocks the root requested by a factory added before compilation', async () => {
    await MockBuilder(TargetModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .beforeCompileComponents(testBed =>
        testBed.overrideModule(TargetModule, {
          add: {
            providers: [
              {
                provide: OWNER,
                useFactory: () => ({ root: inject(RootService) }),
              },
            ],
          },
        }),
      );
    const owner = TestBed.inject(OWNER);

    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(owner.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('runs the override factory with the mocked root', async () => {
    let calls = 0;
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({ provide: OWNER, useClass: ModuleService })
      .beforeCompileComponents(testBed =>
        testBed.overrideProvider(OWNER, {
          useFactory: () => {
            calls += 1;
            return { root: inject(RootService) };
          },
        }),
      );
    const owner = TestBed.inject(OWNER);

    expect(calls).toBe(1);
    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(owner.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('resolves dependencies when a factory overrides a value provider', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({ provide: OWNER, useValue: undefined })
      .beforeCompileComponents(testBed =>
        testBed.overrideProvider(OWNER, {
          deps: [RootService],
          useFactory: (root: RootService) => ({ root }),
        }),
      );
    const owner = TestBed.inject(OWNER);

    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(owner.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('mocks the root of a class added by a later TestBed configuration', async () => {
    await MockBuilder(TargetModule).mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [{ provide: OWNER, useClass: ModuleService }],
    });
    const owner = TestBed.inject(OWNER);

    expect(owner instanceof ModuleService).toBe(true);
    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(owner.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('applies the root policy when TestBed supplies the first class', async () => {
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({ providers: [ModuleService] });
    const owner = TestBed.inject(ModuleService);

    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(owner.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('honors an explicit keep in a later class provider', async () => {
    await MockBuilder(TargetModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(RootService);
    TestBed.configureTestingModule({ providers: [ModuleService] });
    const owner = TestBed.inject(ModuleService);

    expect(isMockOf(owner.root, RootService)).toBe(false);
    expect(owner.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(1);
  });
});
