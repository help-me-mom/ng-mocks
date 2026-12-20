import { Component, Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {
  public readonly value = 'real';
}

@Injectable()
class TargetService {
  public read(): string {
    return 'real';
  }
}

const LABEL = new InjectionToken<string>('label');
const LOCAL = new InjectionToken<RootService>('local');
const factory = {
  provide: LOCAL,
  useFactory: (root: RootService) => root,
  deps: [RootService],
};

@Component({
  standalone: true,
  template: '',
  providers: [TargetService, { provide: LABEL, useValue: 'initial' }],
})
class HostComponent {}

@Component({ standalone: true, template: '', providers: [factory] })
class FactoryHost {}

/**
 * A standalone component's original providers could mask TestBed changes to local factories.
 * Check that a removed factory leaves its root dependency real and an added view factory gets a mock.
 * Mocking a neighboring service must preserve the added local value.
 */
describe('MockBuilder:standalone node overrides', () => {
  afterEach(ngMocks.reset);

  it('keeps an added local provider when an adjacent service is mocked', async () => {
    TestBed.overrideComponent(HostComponent, {
      add: { providers: [{ provide: LABEL, useValue: 'latest' }] },
    });
    await MockBuilder().keep(HostComponent).mock(TargetService);
    const injector =
      TestBed.createComponent(HostComponent).debugElement.injector;
    expect(injector.get(TargetService).read()).toBeUndefined();
    expect(injector.get(LABEL)).toBe('latest');
  });

  it('leaves the root service real when the local factory is removed', async () => {
    TestBed.overrideComponent(FactoryHost, {
      set: { providers: [] },
    });
    await MockBuilder()
      .keep(FactoryHost)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('leaves the root service real after a cached local factory is removed', async () => {
    const builder = MockBuilder()
      .keep(FactoryHost)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    builder.build();
    TestBed.overrideComponent(FactoryHost, {
      set: { providers: [] },
    });
    await builder;
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('mocks the root dependency of an added view factory', async () => {
    TestBed.overrideComponent(HostComponent, {
      add: { viewProviders: [factory] },
    });
    await MockBuilder()
      .keep(HostComponent)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const injector =
      TestBed.createComponent(HostComponent).debugElement.injector;
    expect(isMockOf(injector.get(LOCAL), RootService)).toBe(true);
    expect(injector.get(LOCAL)).toBe(ngMocks.get(RootService));
  });
});
