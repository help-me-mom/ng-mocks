import { InjectionToken, NgModule } from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

const CLIENT = new InjectionToken<object>('client');
let calls = 0;

// View Engine can copy plain object literals.
class SuppliedClient {}

@NgModule({
  providers: [
    {
      provide: CLIENT,
      useExisting: undefined,
      useFactory: () => {
        calls += 1;
        return { real: true };
      },
    },
  ],
})
class ClientModule {}

describe('tokens-factory:optional alias', () => {
  it('mocks the factory when the alias is unset', async () => {
    calls = 0;
    await MockBuilder().mock(ClientModule);

    expect(ngMocks.get(CLIENT)).toEqual({});
    expect(calls).toBe(0);
  });

  it('keeps an alias when the factory is unset', async () => {
    const source = new InjectionToken<object>('source');
    const supplied = new SuppliedClient();
    await MockBuilder()
      .mock({
        ngModule: ClientModule,
        providers: [
          {
            provide: CLIENT,
            useExisting: source,
            useFactory: undefined,
          },
        ],
      })
      .provide({ provide: source, useValue: supplied });

    expect(ngMocks.get(CLIENT)).toBe(supplied);
  });

  it('keeps an alias when the factory getter returns undefined', async () => {
    const source = new InjectionToken<object>('source');
    const supplied = new SuppliedClient();
    await MockBuilder()
      .mock({
        ngModule: ClientModule,
        providers: [
          {
            provide: CLIENT,
            useExisting: source,
            get useFactory() {
              return undefined;
            },
          },
        ],
      })
      .provide({ provide: source, useValue: supplied });

    expect(ngMocks.get(CLIENT)).toBe(supplied);
  });

  it('switches from a mocked factory to an alias on the same wrapper', async () => {
    const source = new InjectionToken<object>('source');
    const supplied = new SuppliedClient();
    const provider: {
      provide: InjectionToken<object>;
      useExisting: InjectionToken<object>;
      useFactory?: () => object;
    } = {
      provide: CLIENT,
      useExisting: source,
      useFactory: () => ({}),
    };
    const builder = MockBuilder()
      .mock({ ngModule: ClientModule, providers: [provider] })
      .provide({ provide: source, useValue: supplied });
    builder.build();
    provider.useFactory = undefined;

    await builder;
    expect(ngMocks.get(CLIENT)).toBe(supplied);
  });
});
