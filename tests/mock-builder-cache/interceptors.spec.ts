import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { forwardRef, Injectable, NgModule } from '@angular/core';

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
