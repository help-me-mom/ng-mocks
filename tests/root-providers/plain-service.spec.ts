import { inject, Injectable, NgModule } from '@angular/core';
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
