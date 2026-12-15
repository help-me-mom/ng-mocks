import {
  Component,
  forwardRef,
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

describe('MockBuilder:standalone sibling registrations', () => {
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

  @Component({
    standalone: true,
    imports: [FactoryModule],
    selector: 'cache-factory-host',
    template: '',
  })
  class FactoryHost {}

  @NgModule({})
  class OriginalModule {}
  @NgModule({ imports: [FactoryHost] })
  class ReplacementModule {}

  const registeredHost = new FactoryHost();
  const hostProvider = {
    provide: FactoryHost,
    useValue: registeredHost,
  };
  @NgModule({ providers: [hostProvider] })
  class HostRegistrationModule {}

  it('applies the exclusion when a later sibling provides the standalone host', async () => {
    @NgModule({
      imports: [ReplacementModule, HostRegistrationModule],
    })
    class LaterRegistrationModule {}

    await MockBuilder()
      .replace(OriginalModule, LaterRegistrationModule)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(FactoryHost)).toBe(registeredHost);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('applies the same exclusion when a sibling provides the host first', async () => {
    @NgModule({
      imports: [HostRegistrationModule, ReplacementModule],
    })
    class EarlierRegistrationModule {}

    await MockBuilder()
      .replace(OriginalModule, EarlierRegistrationModule)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(FactoryHost)).toBe(registeredHost);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('recognizes a host provided through a later standalone import', async () => {
    @Component({
      standalone: true,
      imports: [HostRegistrationModule],
      selector: 'cache-registration-host',
      template: '',
    })
    class RegistrationHost {}
    @NgModule({ imports: [FactoryHost, RegistrationHost] })
    class SiblingHostModule {}

    await MockBuilder()
      .replace(OriginalModule, SiblingHostModule)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(FactoryHost)).toBe(registeredHost);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('uses the registration retained by a second standalone host', async () => {
    @Component({
      standalone: true,
      imports: [HostRegistrationModule],
      selector: 'cache-retained-host',
      template: '',
    })
    class RetainedHost {}
    @NgModule({ imports: [FactoryHost, RetainedHost] })
    class RetainedHostModule {}

    // The second host keeps its original import. That import registers
    // the first host for a TestBed override.
    await MockBuilder()
      .replace(OriginalModule, RetainedHostModule)
      .exclude(HostRegistrationModule)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(FactoryHost)).toBe(registeredHost);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('updates a retained host registration when the provider list changes', async () => {
    const providers = [hostProvider];
    @NgModule({ providers })
    class MutableRegistrationModule {}
    @Component({
      standalone: true,
      imports: [MutableRegistrationModule],
      selector: 'cache-mutable-host',
      template: '',
    })
    class MutableHost {}
    @NgModule({ imports: [FactoryHost, MutableHost] })
    class MutableReplacement {}

    const builder = MockBuilder()
      .replace(OriginalModule, MutableReplacement)
      .exclude(MutableRegistrationModule)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    // Keep the first build cached until the provider list changes.
    builder.build();
    providers.pop();
    await builder;
    expect(() => ngMocks.get(FactoryHost)).toThrow();
    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });

  it('updates the host registration when a retained module drops an import', async () => {
    const imports = [HostRegistrationModule];
    @NgModule({ imports })
    class MutableImportsModule {}
    @Component({
      standalone: true,
      imports: [MutableImportsModule],
      selector: 'cache-mutable-imports-host',
      template: '',
    })
    class MutableImportsHost {}
    @NgModule({ imports: [FactoryHost, MutableImportsHost] })
    class MutableImportsReplacement {}

    const builder = MockBuilder()
      .replace(OriginalModule, MutableImportsReplacement)
      .exclude(MutableImportsModule)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    builder.build();
    imports.pop();
    await builder;
    expect(() => ngMocks.get(FactoryHost)).toThrow();
    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });

  it('recognizes a host provided by a wrapper in a later replacement', async () => {
    @NgModule({})
    class OtherModule {}
    @NgModule({
      imports: [{ ngModule: OtherModule, providers: [hostProvider] }],
    })
    class RegistrationBranch {}
    @NgModule({ imports: [RegistrationBranch] })
    class RegistrationParent {}
    @NgModule({})
    class ReplacedRegistration {}

    // Both replacement trees contribute to the same TestBed overrides.
    await MockBuilder()
      .replace(OriginalModule, ReplacementModule)
      .replace(ReplacedRegistration, RegistrationParent)
      .exclude(FactoryModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(FactoryHost)).toBe(registeredHost);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('reads an excluded wrapper only after a sibling stops registering its host', () => {
    let reads = 0;
    @NgModule({})
    class LazyWrapperModule {}
    @NgModule({
      imports: [
        {
          ngModule: LazyWrapperModule,
          get providers() {
            reads += 1;
            return [];
          },
        },
      ],
    })
    class ExcludedModule {}
    @Component({
      standalone: true,
      imports: [ExcludedModule],
      selector: 'cache-lazy-wrapper-host',
      template: '',
    })
    class LazyWrapperHost {}
    const providers = [
      { provide: LazyWrapperHost, useValue: new LazyWrapperHost() },
    ];
    @NgModule({})
    class LazyRegistrationModule {}
    @NgModule({
      imports: [
        LazyWrapperHost,
        { ngModule: LazyRegistrationModule, providers },
      ],
    })
    class WrappedReplacement {}

    const builder = MockBuilder()
      .replace(OriginalModule, WrappedReplacement)
      .exclude(ExcludedModule);
    builder.build();
    expect(reads).toBe(0);
    builder.build();
    expect(reads).toBe(0);

    // The host now retains its original imports inside the replacement.
    providers.pop();
    builder.build();
    expect(reads).toBe(1);
  });

  it('leaves a discarded import lazy when another retained host registers the override', () => {
    let reads = 0;
    let wrapperReads = 0;
    let moduleReads = 0;
    @Injectable()
    class DiscardedService {
      public constructor(public readonly root: RootService) {}
    }
    @NgModule({})
    class InnerModule {}
    @NgModule({
      imports: [
        {
          ngModule: InnerModule,
          providers: [
            forwardRef(() => {
              wrapperReads += 1;
              return DiscardedService;
            }),
          ],
        },
        {
          ngModule: InnerModule,
          get providers() {
            reads += 1;
            return [];
          },
        },
      ],
      providers: [
        DiscardedService,
        forwardRef(() => {
          moduleReads += 1;
          return DiscardedService;
        }),
      ],
    })
    class DiscardedModule {}
    @Component({
      standalone: true,
      imports: [DiscardedModule],
      selector: 'cache-first-host',
      template: '',
    })
    class FirstHost {}
    const host = new FirstHost();
    @NgModule({ providers: [{ provide: FirstHost, useValue: host }] })
    class HostProviderModule {}
    @Component({
      standalone: true,
      imports: [HostProviderModule],
      selector: 'cache-second-host',
      template: '',
    })
    class SecondHost {}
    @NgModule({ imports: [FirstHost, SecondHost] })
    class TwoHostReplacement {}

    const metadata = MockBuilder()
      .replace(OriginalModule, TwoHostReplacement)
      .exclude(DiscardedModule)
      .exclude(HostProviderModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .build();
    expect(reads).toBe(0);
    expect(wrapperReads).toBe(0);
    expect(moduleReads).toBe(0);

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(FirstHost)).toBe(host);
    expect(() => ngMocks.get(DiscardedService)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('withdraws a registration when a later host removes its provider module', async () => {
    @Component({
      standalone: true,
      imports: [HostRegistrationModule],
      selector: 'cache-middle-host',
      template: '',
    })
    class MiddleHost {}
    const middle = new MiddleHost();
    @NgModule({
      providers: [{ provide: MiddleHost, useValue: middle }],
    })
    class LastProviderModule {}
    @Component({
      standalone: true,
      imports: [LastProviderModule],
      selector: 'cache-last-host',
      template: '',
    })
    class LastHost {}
    @NgModule({ imports: [FactoryHost, MiddleHost, LastHost] })
    class ChainReplacement {}

    await MockBuilder()
      .replace(OriginalModule, ChainReplacement)
      .exclude(FactoryModule)
      .exclude(HostRegistrationModule)
      .exclude(LastProviderModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(ngMocks.get(MiddleHost)).toBe(middle);
    expect(() => ngMocks.get(FactoryHost)).toThrow();
    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });

  it('resolves an unconditional getter before a getter behind a host exclusion', () => {
    let active = 0;
    let excluded = 0;
    @NgModule({})
    class LazyTargetModule {}
    @NgModule({
      imports: [
        {
          ngModule: LazyTargetModule,
          get providers() {
            excluded += 1;
            return [];
          },
        },
      ],
    })
    class InactiveImport {}
    @Component({
      standalone: true,
      imports: [InactiveImport],
      selector: 'cache-lazy-target-host',
      template: '',
    })
    class LazyTargetHost {}
    @NgModule({
      imports: [
        LazyTargetHost,
        {
          ngModule: LazyTargetModule,
          get providers() {
            active += 1;
            return [
              {
                provide: LazyTargetHost,
                useValue: new LazyTargetHost(),
              },
            ];
          },
        },
      ],
    })
    class GetterReplacement {}

    MockBuilder()
      .replace(OriginalModule, GetterReplacement)
      .exclude(InactiveImport)
      .build();

    expect(active).toBe(1);
    expect(excluded).toBe(0);
  });

  it('reads one shared wrapper once when two sibling modules import it', () => {
    let reads = 0;
    @NgModule({})
    class RepeatedModule {}
    const shared = {
      ngModule: RepeatedModule,
      get providers() {
        reads += 1;
        return [hostProvider];
      },
    };
    @NgModule({ imports: [shared] })
    class LeftModule {}
    @NgModule({ imports: [shared] })
    class RightModule {}
    @NgModule({ imports: [FactoryHost, LeftModule, RightModule] })
    class RepeatedReplacement {}

    MockBuilder()
      .replace(OriginalModule, RepeatedReplacement)
      .exclude(FactoryModule)
      .build();

    expect(reads).toBe(1);
  });

  it('terminates when an excluded import provides its own host', async () => {
    @NgModule({
      providers: [
        { provide: forwardRef(() => CircularHost), useValue: {} },
      ],
    })
    class SelfRegistrationModule {}
    @Component({
      standalone: true,
      imports: [SelfRegistrationModule],
      selector: 'cache-circular-host',
      template: '',
    })
    class CircularHost {}
    @NgModule({ imports: [CircularHost] })
    class SelfReplacement {}

    await MockBuilder()
      .replace(OriginalModule, SelfReplacement)
      .exclude(SelfRegistrationModule);

    expect(() => ngMocks.get(CircularHost)).toThrow();
  });
});
