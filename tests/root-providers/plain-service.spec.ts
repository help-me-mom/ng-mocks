import {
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

let constructions = 0;

@Injectable({ providedIn: 'root' })
class RootService {
  public constructor() {
    constructions += 1;
  }
}

// Angular can construct a class without @Injectable when it has no constructor parameters.
class PlainService {
  public readonly root = inject(RootService);
}

const OWNER = new InjectionToken<PlainService>('owner');

@NgModule({ providers: [PlainService] })
class BareModule {}

@NgModule({
  providers: [{ provide: PlainService, useClass: PlainService }],
})
class ClassModule {}

@NgModule({
  providers: [{ provide: PlainService, deps: [] }],
})
class ConstructorModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('root-providers:plain-service', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('keeps the root dependency by default', async () => {
    await MockBuilder(BareModule);
    const service = TestBed.inject(PlainService);

    expect(service.root).toBe(TestBed.inject(RootService));
    expect(isMockOf(service.root, RootService)).toBe(false);
    expect(constructions).toBe(1);
  });

  it('mocks the root field of a directly kept class', async () => {
    await MockBuilder(PlainService).mock(NG_MOCKS_ROOT_PROVIDERS);
    const service = TestBed.inject(PlainService);

    expect(service instanceof PlainService).toBe(true);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('mocks the root field of a class supplied to provide', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide(PlainService)
      .provide({ provide: OWNER, useExisting: PlainService });
    const service = TestBed.inject(OWNER);

    expect(service).toBe(TestBed.inject(PlainService));
    expect(isMockOf(service, PlainService)).toBe(false);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('uses the supplied class for a different provider token', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({ provide: OWNER, useClass: PlainService });
    const service = TestBed.inject(OWNER);

    expect(service instanceof PlainService).toBe(true);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('tracks the current token of a forwarded class provider', async () => {
    const next = new InjectionToken<PlainService>('next');
    let current = OWNER;
    const builder = MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: forwardRef(() => current),
        useClass: PlainService,
      });
    builder.build();
    current = next;
    await builder;

    const service = TestBed.inject(next);
    expect(service instanceof PlainService).toBe(true);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
    expect(() => TestBed.inject(OWNER)).toThrow();
  });

  it('mocks the root field of a supplied constructor provider', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({ provide: PlainService, deps: [] });
    const service = TestBed.inject(PlainService);

    expect(service instanceof PlainService).toBe(true);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('runs a supplied factory once with a mocked root dependency', async () => {
    let calls = 0;
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: OWNER,
        useFactory: () => {
          calls += 1;
          return new PlainService();
        },
      });

    expect(calls).toBe(0);
    const service = TestBed.inject(OWNER);
    expect(service).toBe(TestBed.inject(OWNER));
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
    expect(calls).toBe(1);
  });

  it('keeps a supplied root value for the directly kept class', async () => {
    const value = new RootService();
    await MockBuilder(PlainService)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({ provide: RootService, useValue: value });

    expect(TestBed.inject(PlainService).root).toBe(value);
    expect(TestBed.inject(RootService)).toBe(value);
    expect(constructions).toBe(1);
  });

  it('mocks the root field of a bare class provider', async () => {
    await MockBuilder(BareModule).mock(NG_MOCKS_ROOT_PROVIDERS);
    const service = TestBed.inject(PlainService);

    expect(isMockOf(service, PlainService)).toBe(false);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('mocks the root field of an explicit class provider', async () => {
    await MockBuilder(ClassModule).mock(NG_MOCKS_ROOT_PROVIDERS);
    const service = TestBed.inject(PlainService);

    expect(isMockOf(service, PlainService)).toBe(false);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });

  it('mocks the root field of a constructor provider', async () => {
    await MockBuilder(ConstructorModule).mock(
      NG_MOCKS_ROOT_PROVIDERS,
    );
    const service = TestBed.inject(PlainService);

    expect(isMockOf(service, PlainService)).toBe(false);
    expect(isMockOf(service.root, RootService)).toBe(true);
    expect(service.root).toBe(TestBed.inject(RootService));
    expect(constructions).toBe(0);
  });
});
