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

describe('MockBuilder:standalone forward references', () => {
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

  @NgModule({})
  class OriginalModule {}

  it('leaves nested forward references lazy when a sibling discards an import', () => {
    let importReads = 0;
    let exportReads = 0;
    let wrapperReads = 0;
    let moduleReads = 0;
    @NgModule({
      imports: [
        forwardRef(() => {
          importReads += 1;
          return FactoryModule;
        }),
        {
          get ngModule() {
            wrapperReads += 1;
            return FactoryModule;
          },
          providers: [],
        },
        {
          ngModule: forwardRef(() => {
            moduleReads += 1;
            return FactoryModule;
          }),
          providers: [],
        },
      ],
      exports: [
        forwardRef(() => {
          exportReads += 1;
          return FactoryModule;
        }),
      ],
    })
    class ForwardedImportsModule {}
    @Component({
      standalone: true,
      imports: [ForwardedImportsModule],
      selector: 'cache-forwarded-imports-host',
      template: '',
    })
    class ForwardedImportsHost {}
    const host = new ForwardedImportsHost();
    @NgModule({
      providers: [{ provide: ForwardedImportsHost, useValue: host }],
    })
    class ForwardedHostProviderModule {}
    @Component({
      standalone: true,
      imports: [ForwardedHostProviderModule],
      selector: 'cache-forwarded-provider-host',
      template: '',
    })
    class ForwardedProviderHost {}
    @NgModule({
      imports: [ForwardedImportsHost, ForwardedProviderHost],
    })
    class ForwardedImportsReplacement {}

    const metadata = MockBuilder()
      .replace(OriginalModule, ForwardedImportsReplacement)
      .exclude(ForwardedImportsModule)
      .exclude(ForwardedHostProviderModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .build();
    // The second host supplies the first host before Angular follows its imports.
    expect(importReads).toBe(0);
    expect(exportReads).toBe(0);
    expect(wrapperReads).toBe(0);
    expect(moduleReads).toBe(0);

    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(ForwardedImportsHost)).toBe(host);
    expect(() => ngMocks.get(service)).toThrow();
    expect(ngMocks.get(RootService).value).toBe('real');
  });

  it('resolves a nested forward reference when the replacement keeps the original host imports', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return FactoryModule;
    });
    @NgModule({ imports: [dependency], exports: [dependency] })
    class RetainedImportsModule {}
    @Component({
      standalone: true,
      imports: [RetainedImportsModule],
      selector: 'cache-retained-imports-host',
      template: '',
    })
    class RetainedImportsHost {}
    @NgModule({ imports: [RetainedImportsHost] })
    class RetainedImportsReplacement {}

    const metadata = MockBuilder()
      .replace(OriginalModule, RetainedImportsReplacement)
      .exclude(RetainedImportsModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .build();
    expect(reads).toBe(1);

    TestBed.configureTestingModule(metadata);
    expect(isMockOf(ngMocks.get(service), RootService)).toBe(true);
    expect(ngMocks.get(service)).toBe(ngMocks.get(RootService));
  });
});
