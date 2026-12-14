import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class FirstService {}

@Injectable()
class SecondService {}

const SERVICE = new InjectionToken<FirstService | SecondService>(
  'service',
);

describe('MockBuilder:cached module class providers', () => {
  it('restores a single class provider after a hidden multi flag changes', async () => {
    const recipe = { provide: SERVICE, useClass: FirstService };
    Object.defineProperty(recipe, 'multi', {
      configurable: true,
      value: true,
    });
    @NgModule({ providers: [recipe] })
    class MultiModule {}

    const builder = MockBuilder().mock(MultiModule);
    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);

    Object.defineProperty(recipe, 'multi', { value: false });
    await builder;
    expect(isMockOf(ngMocks.get(SERVICE), FirstService)).toBe(true);
  });

  it('mocks the current class behind a forward reference', async () => {
    let current = FirstService;
    @NgModule({
      providers: [
        { provide: SERVICE, useClass: forwardRef(() => current) },
      ],
    })
    class ForwardedClassModule {}

    const builder = MockBuilder().mock(ForwardedClassModule);
    builder.build();
    current = SecondService;
    await builder;

    expect(isMockOf(ngMocks.get(SERVICE), SecondService)).toBe(true);
  });

  it('mocks the current class returned by an inherited getter', async () => {
    let current = FirstService;
    class Recipe {
      public provide = SERVICE;

      public get useClass(): typeof FirstService {
        return current;
      }
    }

    @NgModule({ providers: [new Recipe()] })
    class InheritedClassModule {}

    const builder = MockBuilder().mock(InheritedClassModule);
    builder.build();
    current = SecondService;
    await builder;

    expect(isMockOf(ngMocks.get(SERVICE), SecondService)).toBe(true);
  });
});
