import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<string>('value');
const WRAPPED = new InjectionToken<string>('wrapped');

@NgModule({ providers: [{ provide: VALUE, useValue: 'first' }] })
class FirstModule {}

@NgModule({ providers: [{ provide: VALUE, useValue: 'second' }] })
class SecondModule {}

describe('MockModule:cached wrapper targets', () => {
  beforeEach(() => ngMocks.globalKeep(VALUE));

  afterEach(() => {
    ngMocks.globalWipe(VALUE);
    ngMocks.globalWipe(FirstModule);
  });

  it('updates a cached parent when the wrapper forwards a different module', () => {
    let target = FirstModule;
    let reads = 0;
    const wrapper = {
      ngModule: forwardRef(() => {
        reads += 1;
        return target;
      }),
    };
    @NgModule({ imports: [wrapper] })
    class RelayModule {}
    @NgModule({ imports: [RelayModule] })
    class ParentModule {}

    const original = MockModule(ParentModule);
    expect(MockModule(ParentModule)).toBe(original);
    target = SecondModule;
    reads = 0;
    const current = MockModule(ParentModule);
    // The parent and its import must resolve the new module together.
    expect(reads).toBe(1);
    expect(MockModule(ParentModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(VALUE)).toBe('second');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(VALUE)).toBe('first');
  });

  it('discards the old providers when a forward reference selects another wrapper for the same module', () => {
    let reads = 0;
    let resolutions = 0;
    const providers = [{ provide: WRAPPED, useValue: 'wrapper' }];
    let wrapper = {
      ngModule: FirstModule,
      get providers() {
        reads += 1;
        return providers;
      },
    };
    const dependency = forwardRef(() => {
      resolutions += 1;
      return wrapper;
    });
    @NgModule({ imports: [dependency] })
    class ForwardedWrapperModule {}

    const original = MockModule(ForwardedWrapperModule);
    expect(MockModule(ForwardedWrapperModule)).toBe(original);
    wrapper = { ngModule: FirstModule, providers: [] };
    reads = 0;
    resolutions = 0;
    const current = MockModule(ForwardedWrapperModule);
    // The displaced wrapper must stay idle even though the module did not change.
    expect(resolutions).toBe(1);
    expect(reads).toBe(0);
    expect(MockModule(ForwardedWrapperModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(VALUE)).toBe('first');
    expect(() => ngMocks.get(WRAPPED)).toThrow();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(WRAPPED)).toBe('');
  });

  it('discards a replaced import before reading its wrapper providers through a cached parent', () => {
    let reads = 0;
    const providers = [{ provide: WRAPPED, useValue: 'wrapper' }];
    const imports = [
      {
        ngModule: FirstModule,
        get providers() {
          reads += 1;
          return providers;
        },
      },
    ];
    @NgModule({ imports: [imports] })
    class NestedImportsModule {}
    @NgModule({ imports: [NestedImportsModule] })
    class NestedParentModule {}

    const original = MockModule(NestedParentModule);
    expect(MockModule(NestedParentModule)).toBe(original);
    imports[0] = { ngModule: SecondModule, providers: [] };
    reads = 0;
    const current = MockModule(NestedParentModule);
    expect(reads).toBe(0);
    expect(MockModule(NestedParentModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(VALUE)).toBe('second');
    expect(() => ngMocks.get(WRAPPED)).toThrow();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(VALUE)).toBe('first');
    expect(ngMocks.get(WRAPPED)).toBe('');
  });

  it('registers providers from a module added to an empty export list', () => {
    const exported: Array<typeof SecondModule> = [];
    @NgModule({ exports: exported })
    class AddedExportModule {}

    const original = MockModule(AddedExportModule);
    expect(MockModule(AddedExportModule)).toBe(original);
    exported.push(SecondModule);
    const current = MockModule(AddedExportModule);
    expect(MockModule(AddedExportModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(VALUE)).toBe('second');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(() => ngMocks.get(VALUE)).toThrow();
  });

  it('leaves the wrapper providers unread when its new module is excluded', () => {
    let reads = 0;
    const providers = [{ provide: WRAPPED, useValue: 'wrapper' }];
    const wrapper = {
      ngModule: SecondModule,
      get providers() {
        reads += 1;
        return providers;
      },
    };
    @NgModule({ imports: [wrapper] })
    class ExcludedParentModule {}

    ngMocks.globalExclude(FirstModule);
    const original = MockModule(ExcludedParentModule);
    wrapper.ngModule = FirstModule;
    reads = 0;
    const current = MockModule(ExcludedParentModule);
    expect(MockModule(ExcludedParentModule)).toBe(current);
    expect(reads).toBe(0);

    TestBed.configureTestingModule({ imports: [current] });
    expect(() => ngMocks.get(WRAPPED)).toThrow();
    expect(() => ngMocks.get(VALUE)).toThrow();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(WRAPPED)).toBe('');
    expect(ngMocks.get(VALUE)).toBe('second');
  });

  it('restores a previously excluded wrapper when its module changes', () => {
    const wrapper = {
      ngModule: FirstModule,
      providers: [{ provide: WRAPPED, useValue: 'wrapper' }],
    };
    @NgModule({ imports: [wrapper] })
    class RestoredParentModule {}

    ngMocks.globalExclude(FirstModule);
    const original = MockModule(RestoredParentModule);
    expect(MockModule(RestoredParentModule)).toBe(original);
    wrapper.ngModule = SecondModule;
    const current = MockModule(RestoredParentModule);
    expect(MockModule(RestoredParentModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(VALUE)).toBe('second');
    expect(ngMocks.get(WRAPPED)).toBe('');
  });

  it('updates a sibling that reused an excluded wrapper from a cached import', () => {
    const wrapper = { ngModule: FirstModule };
    @NgModule({ imports: [wrapper] })
    class FirstParentModule {}
    @NgModule({ imports: [wrapper] })
    class SecondParentModule {}
    @NgModule({ imports: [FirstParentModule, SecondParentModule] })
    class SiblingsModule {}

    ngMocks.globalExclude(FirstModule);
    MockModule(FirstParentModule);
    MockModule(SiblingsModule);
    // The second parent first encountered the wrapper through the cached exclusion.
    wrapper.ngModule = SecondModule;
    const current = MockModule(SecondParentModule);
    expect(MockModule(SecondParentModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(VALUE)).toBe('second');
  });
});
