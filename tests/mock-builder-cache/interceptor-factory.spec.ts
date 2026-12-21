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

let factory: (() => FirstInterceptor) | undefined;

class Recipe {
  public readonly provide = HTTP_INTERCEPTORS;
  public readonly multi = true;
  public readonly useClass = FirstInterceptor;

  public get useFactory() {
    return factory;
  }
}

@NgModule({
  providers: [
    new Recipe(),
    {
      provide: HTTP_INTERCEPTORS,
      useClass: SecondInterceptor,
      multi: true,
    },
  ],
})
class InterceptorModule {}

/**
 * A cached interceptor list could retain the previous choice between a class and a factory.
 * Switch the factory on and off and check which classes Angular keeps in registration order.
 * Filtering interceptors must leave the excluded factory idle.
 */
describe('MockBuilder:optional interceptor factory', () => {
  afterEach(ngMocks.reset);

  it('includes a kept class after a factory was excluded', async () => {
    factory = () => new FirstInterceptor();
    const builder = MockBuilder(
      [FirstInterceptor, SecondInterceptor],
      InterceptorModule,
    )
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS);
    builder.build();
    factory = undefined;
    await builder;

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    expect(interceptors.length).toBe(2);
    expect(interceptors[0] instanceof FirstInterceptor).toBe(true);
    expect(interceptors[1] instanceof SecondInterceptor).toBe(true);
  });

  it('excludes a new factory even when the previous class was kept', async () => {
    let calls = 0;
    factory = undefined;
    const builder = MockBuilder(
      [FirstInterceptor, SecondInterceptor],
      InterceptorModule,
    )
      .exclude(NG_MOCKS_INTERCEPTORS)
      .keep(HTTP_INTERCEPTORS);
    builder.build();
    factory = () => {
      calls += 1;
      return new FirstInterceptor();
    };
    await builder;

    const interceptors = ngMocks.get(HTTP_INTERCEPTORS);
    if ('ɵmod' in InterceptorModule) {
      expect(interceptors.length).toBe(1);
      expect(interceptors[0] instanceof SecondInterceptor).toBe(true);
    } else {
      // The class remains active on View Engine, even when the factory is present.
      expect(interceptors.length).toBe(2);
      expect(interceptors[0] instanceof FirstInterceptor).toBe(true);
      expect(interceptors[1] instanceof SecondInterceptor).toBe(true);
    }
    expect(calls).toBe(0);
  });
});
