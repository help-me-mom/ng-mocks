import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { forwardRef, Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  NG_MOCKS_INTERCEPTORS,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class FirstInterceptor {}

@Injectable()
class SecondInterceptor {}

@NgModule({
  providers: [
    FirstInterceptor,
    SecondInterceptor,
    {
      provide: HTTP_INTERCEPTORS,
      useExisting: FirstInterceptor,
      multi: true,
    },
    {
      provide: HTTP_INTERCEPTORS,
      useExisting: SecondInterceptor,
      multi: true,
    },
  ],
})
class InterceptorModule {}

describe('MockBuilder:cached interceptor aliases', () => {
  it('uses the supplied interceptor token when filtering its forwarded alias', () => {
    let reads = 0;
    let current = FirstInterceptor;
    const dependency = forwardRef(() => {
      reads += 1;
      return reads === 1 ? SecondInterceptor : current;
    });
    @NgModule({
      providers: [
        {
          provide: HTTP_INTERCEPTORS,
          useExisting: dependency,
          multi: true,
        },
      ],
    })
    class SuppliedInterceptorModule {}

    const supplied = new SecondInterceptor();
    const metadata = MockBuilder(undefined, SuppliedInterceptorModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS)
      .provide({ provide: dependency, useValue: supplied })
      .build();

    // A second read during filtering would drop the supplied interceptor.
    expect(reads).toBe(1);
    current = SecondInterceptor;
    TestBed.configureTestingModule(metadata);
    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(1);
    expect(supplied).toBe(interceptors[0]);
  });

  it('reads a supplied interceptor alias once and skips a discarded factory', () => {
    let aliases = 0;
    let factories = 0;
    @NgModule({
      providers: [
        {
          provide: HTTP_INTERCEPTORS,
          multi: true,
          get useFactory() {
            factories += 1;
            return () => new FirstInterceptor();
          },
        },
        {
          provide: HTTP_INTERCEPTORS,
          multi: true,
          get useExisting() {
            aliases += 1;
            return SecondInterceptor;
          },
        },
      ],
    })
    class FilteredModule {}

    const supplied = new SecondInterceptor();
    const metadata = MockBuilder(undefined, FilteredModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS)
      .provide({ provide: SecondInterceptor, useValue: supplied })
      .build();

    expect(aliases).toBe(1);
    expect(factories).toBe(0);
    TestBed.configureTestingModule(metadata);
    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(1);
    expect(supplied).toBe(interceptors[0]);
    expect(factories).toBe(0);
  });

  it('uses the same interceptor selections when discovering root dependencies', () => {
    let aliases = 0;
    let classes = 0;
    @NgModule({
      providers: [
        FirstInterceptor,
        {
          provide: HTTP_INTERCEPTORS,
          multi: true,
          get useClass() {
            classes += 1;
            return FirstInterceptor;
          },
        },
        {
          provide: HTTP_INTERCEPTORS,
          multi: true,
          get useExisting() {
            aliases += 1;
            return FirstInterceptor;
          },
        },
      ],
    })
    class RootModule {}

    const metadata = MockBuilder(FirstInterceptor, RootModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .build();

    // Angular reads the recipes again when it installs them.
    expect(aliases).toBe(1);
    expect(classes).toBe(1);
    TestBed.configureTestingModule(metadata);
    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(2);
    expect(interceptors[0] instanceof FirstInterceptor).toBe(true);
    expect(ngMocks.get(FirstInterceptor)).toBe(interceptors[1]);
  });

  it('shares one selection between a forwarded interceptor class and its alias', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return FirstInterceptor;
    });
    @NgModule({
      providers: [
        FirstInterceptor,
        {
          provide: HTTP_INTERCEPTORS,
          useClass: dependency,
          multi: true,
        },
        {
          provide: HTTP_INTERCEPTORS,
          useExisting: dependency,
          multi: true,
        },
      ],
    })
    class SharedInterceptorModule {}

    const metadata = MockBuilder(
      FirstInterceptor,
      SharedInterceptorModule,
    )
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS)
      .build();

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(2);
    expect(interceptors[0] instanceof FirstInterceptor).toBe(true);
    expect(ngMocks.get(FirstInterceptor)).toBe(interceptors[1]);
    expect(interceptors[0]).not.toBe(interceptors[1]);
  });

  it('restores a forwarded alias when it selects the supplied interceptor', async () => {
    let current = FirstInterceptor;
    @NgModule({
      providers: [
        FirstInterceptor,
        SecondInterceptor,
        // Keep the token registered while the forwarded alias is excluded.
        {
          provide: HTTP_INTERCEPTORS,
          useExisting: SecondInterceptor,
          multi: true,
        },
        {
          provide: HTTP_INTERCEPTORS,
          useExisting: forwardRef(() => current),
          multi: true,
        },
      ],
    })
    class ForwardedAliasModule {}

    const supplied = new SecondInterceptor();
    const builder = MockBuilder(null, ForwardedAliasModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS)
      .provide({ provide: SecondInterceptor, useValue: supplied });
    builder.build();
    current = SecondInterceptor;
    await builder;

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(2);
    expect(supplied).toBe(interceptors[0]);
    expect(supplied).toBe(interceptors[1]);
  });

  it('keeps only the alias for the currently supplied token', async () => {
    const supplied = new SecondInterceptor();
    let current = FirstInterceptor;
    const builder = MockBuilder(null, InterceptorModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS)
      .provide({
        provide: forwardRef(() => current),
        useValue: supplied,
      });
    builder.build();
    current = SecondInterceptor;
    await builder;

    expect(ngMocks.get(SecondInterceptor)).toBe(supplied);
    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(1);
    expect(supplied).toBe(interceptors[0]);
  });
});
