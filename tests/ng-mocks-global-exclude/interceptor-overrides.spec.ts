import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { Injectable, NgModule } from '@angular/core';

import {
  MockBuilder,
  NG_MOCKS_INTERCEPTORS,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class AliasInterceptor {}

@Injectable()
class ClassInterceptor {}

@NgModule({
  providers: [
    AliasInterceptor,
    ClassInterceptor,
    {
      provide: HTTP_INTERCEPTORS,
      useFactory: undefined,
      useExisting: AliasInterceptor,
      multi: true,
    },
    {
      provide: HTTP_INTERCEPTORS,
      useFactory: undefined,
      useClass: ClassInterceptor,
      multi: true,
    },
  ],
})
class InterceptorModule {}

describe('ng-mocks-global-exclude:interceptor overrides', () => {
  it('keeps the selected alias when the factory is unset', async () => {
    await MockBuilder(AliasInterceptor, InterceptorModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS);

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(1);
    expect(ngMocks.get(AliasInterceptor)).toBe(interceptors[0]);
  });

  it('keeps the selected class when the factory is unset', async () => {
    await MockBuilder(ClassInterceptor, InterceptorModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS);

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(1);
    expect(interceptors[0] instanceof ClassInterceptor).toBe(true);
  });
});
