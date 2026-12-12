import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { forwardRef, Injectable, NgModule } from '@angular/core';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_INTERCEPTORS,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class TargetInterceptor {}

@Injectable()
class OtherInterceptor {}

@NgModule({
  providers: [
    TargetInterceptor,
    OtherInterceptor,
    {
      provide: HTTP_INTERCEPTORS,
      useClass: forwardRef(() => TargetInterceptor),
      multi: true,
    },
    {
      provide: HTTP_INTERCEPTORS,
      useExisting: OtherInterceptor,
      multi: true,
    },
  ],
})
class TargetModule {}

describe('ng-mocks-global-exclude:interceptors', () => {
  afterEach(() => ngMocks.globalWipe(NG_MOCKS_INTERCEPTORS));

  it('keeps an interceptor selected through a forward reference', async () => {
    await MockBuilder(TargetInterceptor, TargetModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS);

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(1);
    expect(interceptors[0] instanceof TargetInterceptor).toBe(true);
    expect(isMockOf(interceptors[0], TargetInterceptor)).toBe(false);
  });

  it('preserves an explicitly mocked interceptor alias', async () => {
    const supplied = new OtherInterceptor();
    await MockBuilder(null, TargetModule)
      .exclude(NG_MOCKS_INTERCEPTORS)
      .mock(OtherInterceptor, supplied, { precise: true })
      .keep(HTTP_INTERCEPTORS);

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(1);
    expect(supplied).toBe(interceptors[0]);
  });

  it('applies the global exclusion while preserving the selected alias', async () => {
    ngMocks.globalExclude(NG_MOCKS_INTERCEPTORS);
    await MockBuilder(OtherInterceptor, TargetModule).keep(
      HTTP_INTERCEPTORS,
    );

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(1);
    expect(ngMocks.get(OtherInterceptor)).toBe(interceptors[0]);
  });
});
