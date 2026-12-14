import { forwardRef, InjectionToken, NgModule } from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<string>('value');

@NgModule({ providers: [{ provide: VALUE, useValue: 'first' }] })
class FirstModule {}

@NgModule({ providers: [{ provide: VALUE, useValue: 'second' }] })
class SecondModule {}

describe('MockBuilder:cached module imports', () => {
  it('uses the new module after an import changes in place', async () => {
    const imports = [FirstModule];
    @NgModule({ imports })
    class ParentModule {}

    const builder = MockBuilder().mock(ParentModule).keep(VALUE);
    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);

    imports[0] = SecondModule;
    await builder;
    expect(ngMocks.get(VALUE)).toBe('second');
  });

  it('follows a forwarded import when the module changes', async () => {
    let current = FirstModule;
    @NgModule({ imports: [forwardRef(() => current)] })
    class ForwardedImportModule {}

    const builder = MockBuilder()
      .mock(ForwardedImportModule)
      .keep(VALUE);
    builder.build();
    current = SecondModule;
    await builder;

    expect(ngMocks.get(VALUE)).toBe('second');
  });

  it('restores a wrapper when its module is no longer excluded', async () => {
    const wrapper = {
      ngModule: FirstModule,
      providers: [{ provide: VALUE, useValue: 'wrapper' }],
    };
    @NgModule({ imports: [wrapper] })
    class WrappedImportModule {}

    const builder = MockBuilder()
      .mock(WrappedImportModule)
      .exclude(FirstModule)
      .keep(VALUE);
    builder.build();
    wrapper.ngModule = SecondModule;
    await builder;

    expect(ngMocks.get(VALUE)).toBe('wrapper');
  });
});
