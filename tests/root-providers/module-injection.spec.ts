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
    constructions++;
  }
}

@Injectable()
class ModuleService {
  public readonly root = inject(RootService);
}

const OWNER = new InjectionToken<ModuleService>('owner');
const MANY = new InjectionToken<ModuleService[]>('many');

@NgModule({
  providers: [{ provide: OWNER, useClass: ModuleService }],
})
class LazyModule {}

@NgModule({
  providers: [{ provide: OWNER, useClass: ModuleService }],
})
class EagerModule {
  public readonly owner = inject(OWNER);
}

@NgModule({})
class DirectModule {
  public readonly root = inject(RootService);
}

@NgModule({})
class OriginalModule {}

@NgModule({ imports: [DirectModule] })
class ReplacementModule {}

@NgModule({
  providers: [
    { provide: MANY, multi: true, useClass: ModuleService },
    {
      provide: MANY,
      multi: true,
      useFactory: () => ({ root: inject(RootService) }),
    },
  ],
})
class MultiModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('root-providers:module-injection', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('applies root mocking to a lazy provider', async () => {
    await MockBuilder(LazyModule).mock(NG_MOCKS_ROOT_PROVIDERS);
    const owner = TestBed.inject(OWNER);
    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('mocks the root requested by a factory added to a kept module', async () => {
    TestBed.overrideModule(OriginalModule, {
      add: {
        providers: [
          {
            provide: OWNER,
            useFactory: () => ({ root: inject(RootService) }),
          },
        ],
      },
    });
    await MockBuilder(OriginalModule).mock(NG_MOCKS_ROOT_PROVIDERS);

    // The factory makes the first request for the root service.
    const owner = TestBed.inject(OWNER);
    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(owner.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('mocks the root of a lazy provider from a replacement module', async () => {
    await MockBuilder()
      .replace(OriginalModule, LazyModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const owner = TestBed.inject(OWNER);
    expect(owner instanceof ModuleService).toBe(true);
    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(owner.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('preserves an explicitly kept root in a replacement module', async () => {
    await MockBuilder()
      .replace(OriginalModule, LazyModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(RootService);
    const owner = TestBed.inject(OWNER);
    expect(isMockOf(owner.root, RootService)).toBe(false);
    expect(owner.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(1);
  });

  it('applies root mocking during module construction', async () => {
    await MockBuilder(EagerModule).mock(NG_MOCKS_ROOT_PROVIDERS);
    const owner = TestBed.inject(OWNER);
    expect(TestBed.inject(EagerModule).owner).toBe(owner);
    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('mocks a root field on the kept module itself', async () => {
    await MockBuilder(DirectModule).mock(NG_MOCKS_ROOT_PROVIDERS);
    const root = TestBed.inject(DirectModule).root;
    expect(isMockOf(root, RootService)).toBe(true);
    expect(root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('mocks a root field on a module imported by a replacement', async () => {
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const root = TestBed.inject(DirectModule).root;
    expect(isMockOf(root, RootService)).toBe(true);
    expect(root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('applies a named mock during module construction', async () => {
    await MockBuilder(EagerModule).mock(RootService);
    const owner = TestBed.inject(OWNER);
    expect(TestBed.inject(EagerModule).owner).toBe(owner);
    expect(isMockOf(owner.root, RootService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('applies root mocking to kept multi providers', async () => {
    await MockBuilder(MultiModule).mock(NG_MOCKS_ROOT_PROVIDERS);
    const owners = TestBed.inject(MANY);
    expect(owners.length).toBe(2);
    expect(owners[0] instanceof ModuleService).toBe(true);
    expect(owners[0].root).toBe(owners[1].root);
    expect(isMockOf(owners[0].root, RootService)).toBe(true);
    expect(isMockOf(owners[1].root, RootService)).toBe(true);
    expect(owners[0].root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('shares a mock root across multi providers from a replacement module', async () => {
    await MockBuilder()
      .replace(OriginalModule, MultiModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const owners = TestBed.inject(MANY);
    expect(owners.length).toBe(2);
    expect(owners[0] instanceof ModuleService).toBe(true);
    expect(isMockOf(owners[0].root, RootService)).toBe(true);
    expect(owners[0].root).toBe(owners[1].root);
    expect(owners[0].root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('preserves an explicitly kept root in both multi providers', async () => {
    await MockBuilder(MultiModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(RootService);
    const owners = TestBed.inject(MANY);
    expect(owners[0].root).toBe(owners[1].root);
    expect(owners[0].root).toBe(TestBed.inject(RootService));
    expect(isMockOf(owners[0].root, RootService)).toBe(false);
    expect(constructions).toBe(1);
  });
});
