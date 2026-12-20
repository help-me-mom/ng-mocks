import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { Injectable, NgModule } from '@angular/core';

import {
  MockBuilder,
  NG_MOCKS_INTERCEPTORS,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class FirstInterceptor {}

@Injectable()
class SecondInterceptor {}

@NgModule({
  providers: [
    {
      provide: HTTP_INTERCEPTORS,
      useClass: FirstInterceptor,
      multi: true,
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: SecondInterceptor,
      multi: true,
    },
  ],
})
class InterceptorModule {}

/**
 * Supplying an interceptor instance could hide a change to the global keep for its class.
 * Check that adding or clearing the keep updates the cached HTTP_INTERCEPTORS list in order.
 * The class provider and the separately supplied instance must stay independent.
 */
describe('MockBuilder:cached interceptor classes', () => {
  afterEach(() => {
    ngMocks.globalWipe(FirstInterceptor);
  });

  it('keeps an interceptor class independently of a supplied instance', async () => {
    ngMocks.globalKeep(FirstInterceptor);
    const supplied = new FirstInterceptor();
    await MockBuilder(SecondInterceptor, InterceptorModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS)
      .provide({ provide: FirstInterceptor, useValue: supplied });

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(2);
    expect(interceptors[0] instanceof FirstInterceptor).toBe(true);
    expect(interceptors[0] === supplied).toBe(false);
    expect(interceptors[1] instanceof SecondInterceptor).toBe(true);
    expect(ngMocks.get(FirstInterceptor)).toBe(supplied);
  });

  it('adds a newly kept interceptor class on reuse', async () => {
    const supplied = new FirstInterceptor();
    const builder = MockBuilder(SecondInterceptor, InterceptorModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS)
      .provide({ provide: FirstInterceptor, useValue: supplied });
    builder.build();
    ngMocks.globalKeep(FirstInterceptor);
    await builder;

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(2);
    expect(interceptors[0] instanceof FirstInterceptor).toBe(true);
    expect(interceptors[0] === supplied).toBe(false);
    expect(interceptors[1] instanceof SecondInterceptor).toBe(true);
    expect(ngMocks.get(FirstInterceptor)).toBe(supplied);
  });

  it('drops the interceptor class when the global keep is cleared', async () => {
    const supplied = new FirstInterceptor();
    ngMocks.globalKeep(FirstInterceptor);
    const builder = MockBuilder(SecondInterceptor, InterceptorModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS)
      .provide({ provide: FirstInterceptor, useValue: supplied });
    builder.build();
    ngMocks.globalWipe(FirstInterceptor);
    await builder;

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(1);
    expect(interceptors[0] instanceof SecondInterceptor).toBe(true);
    expect(ngMocks.get(FirstInterceptor)).toBe(supplied);
  });
});
