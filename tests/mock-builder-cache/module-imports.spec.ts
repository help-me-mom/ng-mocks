import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<string>('value');

@NgModule({ providers: [{ provide: VALUE, useValue: 'first' }] })
class FirstModule {}

@NgModule({ providers: [{ provide: VALUE, useValue: 'second' }] })
class SecondModule {}

describe('MockBuilder:cached module imports', () => {
  it('resolves a kept import and its re-export once per build', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return FirstModule;
    });
    @NgModule({ imports: [dependency], exports: [dependency] })
    class KeptParentModule {}

    const builder = MockBuilder().keep(KeptParentModule);
    builder.build();
    expect(reads).toBe(1);
    builder.build();
    expect(reads).toBe(2);
  });

  it('resolves a mocked import and its re-export once per build', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return FirstModule;
    });
    @NgModule({ imports: [dependency], exports: [dependency] })
    class MockedParentModule {}

    const builder = MockBuilder().mock(MockedParentModule);
    builder.build();
    expect(reads).toBe(1);
    builder.build();
    expect(reads).toBe(2);
  });

  it('keeps the first module returned by a direct wrapper getter', () => {
    let reads = 0;
    const wrapper = {
      get ngModule() {
        reads += 1;
        return reads === 1 ? FirstModule : SecondModule;
      },
    };

    const metadata = MockBuilder().keep(wrapper).build();

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(VALUE)).toBe('first');
  });

  it('reads a mocked wrapper and its shared module reference once before injection', () => {
    let reads = 0;
    let resolutions = 0;
    const wrapped = new InjectionToken<string>('wrapped');
    const dependency = forwardRef(() => {
      resolutions += 1;
      return FirstModule;
    });
    @NgModule({
      imports: [
        dependency,
        {
          get ngModule() {
            reads += 1;
            return dependency;
          },
          providers: [{ provide: wrapped, useValue: 'wrapper' }],
        },
      ],
    })
    class MockedWrapperModule {}

    const metadata = MockBuilder()
      .mock(MockedWrapperModule)
      .keep(VALUE)
      .keep(wrapped)
      .build();
    expect(reads).toBe(1);
    expect(resolutions).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(VALUE)).toBe('first');
    expect(ngMocks.get(wrapped)).toBe('wrapper');
  });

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

  it('refreshes providers after a re-export changes in place', async () => {
    // Angular also registers providers from exported modules.
    const exported = [FirstModule];
    @NgModule({ exports: exported })
    class ReexportModule {}

    const builder = MockBuilder().mock(ReexportModule).keep(VALUE);
    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);

    exported[0] = SecondModule;
    await builder;
    expect(ngMocks.get(VALUE)).toBe('second');
  });

  it('follows a forwarded re-export when the module changes', async () => {
    let current = FirstModule;
    @NgModule({ exports: [forwardRef(() => current)] })
    class ForwardedExportModule {}

    const builder = MockBuilder()
      .mock(ForwardedExportModule)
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
