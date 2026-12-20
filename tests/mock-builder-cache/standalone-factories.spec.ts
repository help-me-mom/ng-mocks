import {
  Component,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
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

const service = new InjectionToken<RootService>('service');
@NgModule({
  providers: [
    {
      provide: service,
      useFactory: (root: RootService) => root,
      deps: [RootService],
    },
  ],
})
class FactoryModule {}

@Component({ standalone: true, template: '' })
class HostComponent {}

@Component({
  standalone: true,
  imports: [FactoryModule],
  template: '',
})
class FactoryHost {}

/**
 * A standalone import override could leave a removed factory's root dependency mocked.
 * Check removal before and after a cached build and verify that the factory token disappears.
 * An added import must receive the shared root mock, including inside a replacement module.
 */
describe('MockBuilder:standalone factory overrides', () => {
  afterEach(ngMocks.reset);

  it('ignores a factory removed from a kept standalone host', async () => {
    TestBed.overrideComponent(FactoryHost, {
      remove: { imports: [FactoryModule] },
    });
    await MockBuilder()
      .keep(FactoryHost)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('ignores a factory removed after caching the host', async () => {
    const builder = MockBuilder()
      .keep(FactoryHost)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    builder.build();
    TestBed.overrideComponent(FactoryHost, {
      remove: { imports: [FactoryModule] },
    });
    await builder;
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('mocks the root dependency of an added factory', async () => {
    TestBed.overrideComponent(HostComponent, {
      add: { imports: [FactoryModule] },
    });
    await MockBuilder()
      .keep(HostComponent)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });

  it('uses the factory added to a standalone host in a replacement module', async () => {
    @NgModule({})
    class OriginalModule {}
    @NgModule({ imports: [HostComponent] })
    class ReplacementModule {}

    TestBed.overrideComponent(HostComponent, {
      add: { imports: [FactoryModule] },
    });
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });
});
