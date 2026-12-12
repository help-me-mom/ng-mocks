import { Component, inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

let constructions = 0;

@Injectable({ providedIn: 'root' })
class SharedService {
  public readonly name: string = 'real';

  public constructor() {
    constructions += 1;
  }
}

@Component({
  selector: 'root-policy-constructor',
  standalone: true,
  template: '',
})
class ConstructorComponent {
  public constructor(public readonly service: SharedService) {}
}

@Component({
  selector: 'root-policy-inject',
  standalone: true,
  template: '',
})
class InjectComponent {
  public readonly service = inject(SharedService);
  public readonly repeated = inject(SharedService);
}

describe('root-providers:declaration-policy', () => {
  beforeEach(() => {
    constructions = 0;
  });
  afterEach(() => {
    ngMocks.defaultConfig(InjectComponent);
    ngMocks.globalWipe(SharedService);
  });

  // Angular discovers the constructor dependency before the field injection runs.
  // Both consumers must still see their chosen policy in either creation order.
  for (const first of [ConstructorComponent, InjectComponent]) {
    it(`resolves the shared root for each consumer with ${first.name} first`, async () => {
      await MockBuilder()
        .keep(ConstructorComponent, { rootDependencies: 'keep' })
        .keep(InjectComponent, { rootDependencies: 'mock' });

      const initial =
        TestBed.createComponent<ConstructorComponent>(first)
          .componentInstance.service;
      const real = TestBed.createComponent(ConstructorComponent)
        .componentInstance.service;
      const target =
        TestBed.createComponent(InjectComponent).componentInstance;

      expect(real.name).toBe('real');
      expect(isMockOf(target.service, SharedService)).toBe(true);
      expect(target.service.name).toBeUndefined();
      expect(target.repeated).toBe(target.service);
      expect(initial).toBe(
        first === ConstructorComponent ? real : target.service,
      );
      expect(constructions).toBe(1);
    });
  }

  it('shares one real root for matching constructor and field keeps', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(ConstructorComponent, { rootDependencies: 'keep' })
      .keep(InjectComponent, { rootDependencies: 'keep' });

    const real = TestBed.createComponent(ConstructorComponent)
      .componentInstance.service;
    expect(real.name).toBe('real');
    expect(
      TestBed.createComponent(InjectComponent).componentInstance
        .service,
    ).toBe(real);
    expect(constructions).toBe(1);
  });

  it('shares the test-wide root mock with a field injection', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(InjectComponent);

    const target =
      TestBed.createComponent(InjectComponent).componentInstance;
    expect(isMockOf(target.service, SharedService)).toBe(true);
    expect(TestBed.inject(SharedService)).toBe(target.service);
    expect(constructions).toBe(0);
  });

  it('reuses the test-wide root mock when the component also requests a mock', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(InjectComponent, { rootDependencies: 'mock' });

    const target =
      TestBed.createComponent(InjectComponent).componentInstance;
    expect(isMockOf(target.service, SharedService)).toBe(true);
    expect(TestBed.inject(SharedService)).toBe(target.service);
    expect(constructions).toBe(0);
  });

  it('keeps a field dependency also mocked for an unconfigured constructor', async () => {
    await MockBuilder(ConstructorComponent).keep(InjectComponent, {
      rootDependencies: 'keep',
    });

    // The constructor causes the builder to register a mock provider for this token.
    const mocked = TestBed.createComponent(ConstructorComponent)
      .componentInstance.service;
    const kept =
      TestBed.createComponent(InjectComponent).componentInstance;

    expect(isMockOf(mocked, SharedService)).toBe(true);
    expect(kept.service.name).toBe('real');
    expect(kept.repeated).toBe(kept.service);
    expect(kept.service).not.toBe(mocked);
    expect(constructions).toBe(1);
  });

  it('uses the local declaration setting over its default and the test-wide keep', async () => {
    ngMocks.defaultConfig(InjectComponent, {
      rootDependencies: 'keep',
    });
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(InjectComponent, { rootDependencies: 'mock' });

    const mocked =
      TestBed.createComponent(InjectComponent).componentInstance;
    expect(isMockOf(mocked.service, SharedService)).toBe(true);
    expect(mocked.repeated).toBe(mocked.service);
    expect(constructions).toBe(0);

    // Rebuilding with the same declaration must pick up its default again.
    TestBed.resetTestingModule();
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(InjectComponent);

    const kept =
      TestBed.createComponent(InjectComponent).componentInstance;
    expect(kept.service.name).toBe('real');
    expect(kept.repeated).toBe(kept.service);
    expect(constructions).toBe(1);
  });

  it('honors a global mock for a concrete service requested by a kept consumer', async () => {
    ngMocks.globalMock(SharedService);
    await MockBuilder().keep(InjectComponent, {
      rootDependencies: 'keep',
    });

    const target =
      TestBed.createComponent(InjectComponent).componentInstance;

    expect(isMockOf(target.service, SharedService)).toBe(true);
    expect(target.repeated).toBe(target.service);
    expect(constructions).toBe(0);
  });

  it('uses the supplied provider for both policies', async () => {
    const supplied = { name: 'supplied' };
    await MockBuilder()
      .keep(ConstructorComponent, { rootDependencies: 'mock' })
      .keep(InjectComponent, { rootDependencies: 'keep' })
      .provide({ provide: SharedService, useValue: supplied });

    expect(
      TestBed.createComponent(ConstructorComponent).componentInstance
        .service,
    ).toBe(supplied);
    expect(
      TestBed.createComponent(InjectComponent).componentInstance
        .service,
    ).toBe(supplied);
    expect(TestBed.inject(SharedService)).toBe(supplied);
    expect(constructions).toBe(0);
  });
});
